from __future__ import annotations

from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User, UserDeviceProfile
from app.schemas.device_profile import (
    DeviceProfileGetResponse,
    DeviceProfilePutRequest,
    DeviceProfileResponse,
)

CONSENT_KEYS = ("calendar", "sms", "contacts", "files", "photos", "app_usage")

_SAMPLE_LIMIT = 10
_TEXT_LIMIT = 40


def _clean_str(value: object, limit: int = _TEXT_LIMIT) -> str:
    if not isinstance(value, str):
        return ""
    return value.strip()[:limit]


def _clean_list(values: list[str] | None, limit: int = _SAMPLE_LIMIT) -> list[str]:
    if not values:
        return []
    out: list[str] = []
    seen: set[str] = set()
    for raw in values:
        item = _clean_str(raw, _TEXT_LIMIT)
        if item and item not in seen:
            seen.add(item)
            out.append(item)
        if len(out) >= limit:
            break
    return out


def normalize_payload(payload: DeviceProfilePutRequest) -> tuple[dict[str, bool], dict]:
    """Apply per-source consent filtering and keep only aggregated summaries."""
    consents = {key: bool(getattr(payload.consents, key)) for key in CONSENT_KEYS}
    facts: dict = {}

    platform = _clean_str(payload.platform, 20)
    if platform:
        facts["platform"] = platform

    name = _clean_str(payload.name)
    home_address = _clean_str(payload.home_address, 200)

    if consents["calendar"] and payload.calendar is not None:
        facts["calendar"] = {
            "event_count": int(payload.calendar.event_count),
            "busy_days": int(payload.calendar.busy_days),
            "sample_titles": _clean_list(payload.calendar.sample_titles),
        }

    if consents["sms"] and payload.sms is not None:
        facts["sms"] = {
            "message_count": int(payload.sms.message_count),
            "sender_count": int(payload.sms.sender_count),
            "frequent_keywords": _clean_list(payload.sms.frequent_keywords, 12),
        }

    if consents["contacts"] and payload.contacts is not None:
        facts["contacts"] = {
            "contact_count": int(payload.contacts.contact_count),
            "self_name": _clean_str(payload.contacts.self_name) or None,
            "self_address": _clean_str(payload.contacts.self_address, 200) or None,
        }
        # Address book "my card" is only used as fallback after explicit consent.
        if not name and facts["contacts"]["self_name"]:
            name = facts["contacts"]["self_name"]
        if not home_address and facts["contacts"]["self_address"]:
            home_address = facts["contacts"]["self_address"]

    if consents["files"] and payload.files is not None:
        facts["files"] = {
            "file_count": int(payload.files.file_count),
            "file_types": _clean_list(payload.files.file_types, 15),
            "sample_names": _clean_list(payload.files.sample_names, 15),
        }

    if consents["photos"] and payload.photos is not None:
        facts["photos"] = {
            "photo_count": int(payload.photos.photo_count),
            "video_count": int(payload.photos.video_count),
            "earliest": _clean_str(payload.photos.earliest) or None,
            "latest": _clean_str(payload.photos.latest) or None,
            "top_locations": _clean_list(payload.photos.top_locations, 10),
        }

    if consents["app_usage"] and payload.app_usage:
        usage: list[dict] = []
        seen: set[str] = set()
        for item in payload.app_usage:
            app_name = _clean_str(item.app_name, 80)
            if not app_name or app_name in seen:
                continue
            seen.add(app_name)
            usage.append({"app_name": app_name, "minutes": int(item.minutes)})
            if len(usage) >= 60:
                break
        if usage:
            facts["app_usage"] = sorted(
                usage, key=lambda row: (-row["minutes"], row["app_name"])
            )

    if name:
        facts["name"] = name
    if home_address:
        facts["home_address"] = home_address

    return consents, facts


def _format_duration(minutes: int) -> str:
    hours = minutes // 60
    mins = minutes % 60
    if hours and mins:
        return f"{hours} 小时 {mins} 分钟"
    if hours:
        return f"{hours} 小时"
    return f"{mins} 分钟"


def _volume_note(count: int, low: int, high: int) -> str:
    if count <= 0:
        return "目前没有可用的记录"
    if count < low:
        return "数量偏少，更像是一个刚起步或刻意保持精简的样本"
    if count <= high:
        return "数量处于常见区间，能反映出比较稳定的日常节奏"
    return "数量较多，说明这一块在你的生活里占据了比较明显的位置"


def _consent_label(consents: dict[str, bool]) -> tuple[list[str], list[str]]:
    labels = {
        "calendar": "日历日程",
        "sms": "短信概况",
        "contacts": "通讯录",
        "files": "本地文件",
        "photos": "相册",
        "app_usage": "应用使用时长",
    }
    granted = [labels[key] for key in CONSENT_KEYS if consents.get(key)]
    declined = [labels[key] for key in CONSENT_KEYS if not consents.get(key)]
    return granted, declined


def compose_device_profile_text(consents: dict[str, bool], facts: dict) -> str:
    """Deterministically write a multi-thousand-character Chinese portrait."""
    name = facts.get("name") or "未提供姓名"
    address = facts.get("home_address") or "未提供住址"
    platform = facts.get("platform") or "手机端"
    granted, declined = _consent_label(consents)

    lines: list[str] = []
    lines.append(f"{name}的手机数据个人画像")
    lines.append("")
    lines.append(
        f"这份画像基于你在{platform}上主动授权并确认的数据摘要整理而成，"
        f"已授权的数据来源包括：{'、'.join(granted) if granted else '暂无'}。"
        f"未授权或平台暂不支持读取的部分包括：{'、'.join(declined) if declined else '无'}。"
        "画像只记录统计结果、关键词、应用名称与使用分钟数，以及你确认过的姓名和住址；"
        "不会保存短信原文、联系人明细、照片或本地文件的具体内容。"
    )
    lines.append("")

    lines.append("一、基本身份与居住信息")
    lines.append(
        f"姓名：{name}。住址：{address}。"
    )
    lines.append(
        "姓名和住址来自你的主动填写或经你同意后从通讯录“我的名片”读取，"
        "用于让画像有一个明确的归属对象。居住地址会影响你对通勤半径、周末活动范围、"
        "常去的商圈和生活节奏的感知，但它只是背景信息，不会用于匹配打分或排序。"
        "如果后续搬家或信息有变化，可以随时在设备数据画像页面里重新确认并覆盖保存。"
    )
    lines.append("")

    lines.append("二、日历与日程节奏")
    calendar = facts.get("calendar")
    if consents.get("calendar") and calendar is not None:
        event_count = calendar.get("event_count", 0)
        busy_days = calendar.get("busy_days", 0)
        titles = calendar.get("sample_titles") or []
        lines.append(
            f"已读取到的日历事件共 {event_count} 条，覆盖 {busy_days} 个有安排的日期。"
            f"从体量上看，{_volume_note(event_count, 5, 80)}。"
        )
        if titles:
            lines.append(
                "日历中出现的日程标题样本包括：" + "、".join(titles) + "。"
                "这些标题能反映出你近期关注的事情类型，例如工作节点、社交约见、"
                "运动健身、就医或旅行安排等。标题只保留少量样本，不会上传完整日历。"
            )
        else:
            lines.append(
                "日程标题样本为空，可能因为你只授权了统计信息，或近期日历里主要是空白占位。"
                "即便如此，事件数量和忙碌天数仍然能说明你是有计划地安排时间的人。"
            )
        if event_count == 0:
            lines.append(
                "日历里暂时没有事件，说明你可能更习惯用即时消息或备忘录临时约定，"
                "这本身也是一种偏灵活、不喜欢被日程表束缚的生活风格。"
            )
        elif busy_days > 0 and event_count >= busy_days * 4:
            lines.append(
                "平均每个有安排的日期里事件较多，说明你的时间被切分得比较细，"
                "日常需要在不同事项之间频繁切换，可能更需要提前为休息留白。"
            )
        else:
            lines.append(
                "平均每个忙碌日期的事项数量适中，日程密度偏向可持续的节奏，"
                "既能保持计划感，也给自己留出了弹性空间。"
            )
    else:
        lines.append(
            "日历未授权，因此这一段没有具体数据。日历数据通常需要系统日历权限，"
            "授权后只会读取事件数量、忙碌天数和少量标题样本，不会上传日程详情与参与者信息。"
        )
    lines.append("")

    lines.append("三、短信与通信概况")
    sms = facts.get("sms")
    if consents.get("sms") and sms is not None:
        message_count = sms.get("message_count", 0)
        sender_count = sms.get("sender_count", 0)
        keywords = sms.get("frequent_keywords") or []
        lines.append(
            f"短信统计显示共有 {message_count} 条记录，来自 {sender_count} 个不同发送方，"
            f"整体体量{_volume_note(message_count, 20, 500)}。"
        )
        if keywords:
            lines.append(
                "高频关键词摘要是：" + "、".join(keywords) + "。"
                "这些关键词通常对应验证码、快递通知、银行提醒或日常联络，"
                "能够帮助你判断自己在短信渠道里主要处理事务性信息还是私人沟通。"
                "画像不会保存短信正文、号码或任何可识别个人的原文片段。"
            )
        else:
            lines.append(
                "关键词摘要为空，说明你选择了只上传数量统计，或者短信内容类型比较分散。"
                "这种情况下，发送方数量和消息总量仍可作为通信活跃度的参考。"
            )
        lines.append(
            "需要注意的是，iOS 系统不向第三方应用开放短信数据库读取接口，"
            "所以短信部分在 iPhone 上只能由用户手动填写或保持为空；"
            "Android 上的短信读取也受应用商店政策约束，通常只有默认短信应用才能完整读取。"
        )
    else:
        lines.append(
            "短信未授权或当前平台不支持读取，因此这一段没有具体数据。"
            "iOS 没有读取短信的系统接口；Android 需要短信权限且受应用商店政策限制，"
            "本应用不会绕过系统限制去获取短信内容，也不会保存短信原文。"
        )
    lines.append("")

    lines.append("四、通讯录与社交圈规模")
    contacts = facts.get("contacts")
    if consents.get("contacts") and contacts is not None:
        contact_count = contacts.get("contact_count", 0)
        lines.append(
            f"通讯录中保存的联系人数量为 {contact_count} 位。"
            f"从规模看，{_volume_note(contact_count, 30, 400)}。"
            "联系人数量只是一个规模指标，画像不会记录具体姓名、电话号码、备注或头像，"
            "也不会据此判断你的社交质量。"
        )
        if contact_count >= 300:
            lines.append(
                "较大的通讯录通常意味着你长期维护着多圈层的人脉，"
                "从同事、客户到同学、亲友都混合在同一个地址簿里，"
                "这类型用户往往在组织协调和资源连接上更有优势，同时也可能面临"
                "注意力被大量弱关系分散的情况。"
            )
        elif contact_count >= 30:
            lines.append(
                "中等规模的通讯录说明你保留着相对稳定、边界清晰的核心关系网络，"
                "既不至于完全封闭，也不会把大量精力花在泛泛之交上。"
                "这种结构通常和务实、重质量的人际风格相符。"
            )
        else:
            lines.append(
                "较小的通讯录可能意味着你习惯把重要关系放在少数几个渠道里维护，"
                "或者近期更换过手机与账号。它并不等同于社交能力弱，"
                "更多说明你对通讯录的整理有自己的标准。"
            )
    else:
        lines.append(
            "通讯录未授权，因此这一段没有具体数据。通讯录授权后只会统计联系人总数，"
            "并可在你同意时读取“我的名片”中的姓名和地址作为画像基本信息，"
            "不会上传联系人名单和电话号码。"
        )
    lines.append("")

    lines.append("五、相册与影像记录")
    photos = facts.get("photos")
    if consents.get("photos") and photos is not None:
        photo_count = photos.get("photo_count", 0)
        video_count = photos.get("video_count", 0)
        earliest = photos.get("earliest")
        latest = photos.get("latest")
        locations = photos.get("top_locations") or []
        lines.append(
            f"相册中共有 {photo_count} 张照片、{video_count} 个视频。"
            f"总媒体数量{_volume_note(photo_count + video_count, 100, 5000)}。"
        )
        if earliest or latest:
            span = []
            if earliest:
                span.append(f"最早可追溯到 {earliest}")
            if latest:
                span.append(f"最近记录到 {latest}")
            lines.append("拍摄时间范围：" + "，".join(span) + "。")
        if locations:
            lines.append(
                "相册中出现频率较高的拍摄地点包括：" + "、".join(locations) + "。"
                "这些地点摘要能反映出你常活动的区域和偏好的生活场景，"
                "但不会记录每张照片的精确坐标、人物或画面内容。"
            )
        else:
            lines.append(
                "没有可用的拍摄地点摘要，可能因为照片未包含地理位置元数据，"
                "或者你只授权了数量统计。照片本身不会被上传。"
            )
        if video_count > photo_count * 0.3:
            lines.append(
                "视频占比较高，说明你更习惯用动态影像记录生活片段，"
                "对氛围、现场感和过程性内容更敏感，也可能在回忆时偏好更立体的素材。"
            )
        elif photo_count > 0:
            lines.append(
                "照片占绝对多数，说明你更习惯用静态画面捕捉瞬间，"
                "注重构图和可回看的关键节点，这通常对应偏细致、愿意整理生活记忆的习惯。"
            )
    else:
        lines.append(
            "相册未授权，因此这一段没有具体数据。相册授权只会读取照片与视频数量、"
            "拍摄时间范围和地点摘要，不会访问或上传任何照片、视频的画面内容。"
        )
    lines.append("")

    lines.append("六、本地文件与资料管理")
    files = facts.get("files")
    if consents.get("files") and files is not None:
        file_count = files.get("file_count", 0)
        file_types = files.get("file_types") or []
        sample_names = files.get("sample_names") or []
        lines.append(
            f"本地文件摘要中统计到 {file_count} 个文件。"
            f"整体数量{_volume_note(file_count, 10, 500)}。"
        )
        if file_types:
            lines.append(
                "文件类型分布包括：" + "、".join(file_types) + "。"
                "类型分布能看出你手机里更常保存的是文档、表格、图片、压缩包还是音视频资料。"
            )
        else:
            lines.append(
                "文件类型分布为空，可能因为只授权了数量统计，或者所选目录下文件类型较单一。"
            )
        if sample_names:
            lines.append(
                "文件名样本包括：" + "、".join(sample_names) + "。"
                "这些样本只用于提示你常处理的资料类别，不会读取文件正文，"
                "也不会保存文件路径或大小之外的敏感信息。"
            )
        lines.append(
            "iOS 上第三方应用只能通过系统文档选择器读取你主动选中的文件，"
            "无法后台扫描整个文件系统；因此这里的文件摘要只代表你授权选择的范围。"
        )
    else:
        lines.append(
            "本地文件未授权，因此这一段没有具体数据。本地文件只能由你在系统文件选择器中"
            "主动挑选后读取摘要，应用不会扫描整机存储，也不会上传文件内容。"
        )
    lines.append("")

    lines.append("七、各 App 使用时长")
    usage = facts.get("app_usage") or []
    if consents.get("app_usage") and usage:
        total_minutes = sum(int(row.get("minutes", 0)) for row in usage)
        lines.append(
            f"本次共记录 {len(usage)} 个应用的使用时长，合计 {_format_duration(total_minutes)}"
            f"（{total_minutes} 分钟）。各 App 的具体使用时长如下："
        )
        for index, row in enumerate(usage, start=1):
            minutes = int(row.get("minutes", 0))
            app_name = row.get("app_name", "未知应用")
            share = (minutes / total_minutes * 100) if total_minutes else 0.0
            lines.append(
                f"{index}. {app_name}：{minutes} 分钟（{_format_duration(minutes)}，占比 {share:.1f}%）"
            )
        top = usage[:3]
        if top:
            top_desc = "、".join(
                f"{row['app_name']}（{row['minutes']} 分钟）" for row in top
            )
            lines.append(
                f"使用时长排名前三的应用是：{top_desc}。"
                "时长最高的应用通常最直接地暴露你的注意力流向："
                "如果集中在社交或内容平台，说明你日常信息输入和情绪连接的需求较强；"
                "如果集中在工具、效率或学习类应用，说明你更偏向目标驱动的生活方式；"
                "如果游戏或视频类占比较高，则说明你重视放松和沉浸式娱乐。"
            )
        if len(usage) >= 5:
            lines.append(
                "应用分布较广，说明你在多个场景之间切换，日常安排可能比较丰富，"
                "同时也需要留意碎片化使用对专注力的影响。"
            )
        else:
            lines.append(
                "记录到的应用数量不多，说明你的使用场景相对集中，"
                "或者只授权了部分应用的使用时长；这种聚焦程度有助于形成清晰的使用习惯画像。"
            )
        lines.append(
            "应用使用时长在 Android 上需要用户前往系统设置授予“使用情况访问权限”，"
            "在 iOS 上需要 FamilyControls 与屏幕使用时间扩展的特殊授权，"
            "普通应用无法直接读取，因此这里的时长以你授权后实际采集到的数据为准。"
        )
    elif consents.get("app_usage"):
        lines.append(
            "已授权应用使用时长，但本次没有采集到具体记录。"
            "可能是系统尚未授予“使用情况访问权限”，或近期没有可统计的使用数据。"
            "在 Android 上需要前往系统设置开启使用情况访问权限；在 iOS 上需要"
            "FamilyControls 特殊授权与屏幕使用时间扩展，普通权限无法读取。"
        )
    else:
        lines.append(
            "应用使用时长未授权，因此没有各 App 的使用时长记录。"
            "应用使用时长在 Android 上依赖“使用情况访问权限”（PACKAGE_USAGE_STATS），"
            "在 iOS 上依赖 FamilyControls 特殊授权与设备活动扩展；"
            "在未获得授权时，应用不会也无法读取其他 App 的使用情况。"
        )
    lines.append("")

    lines.append("八、综合画像")
    lines.append(
        f"综合目前可用的数据，{name}是一位居住在{address}、使用{platform}的用户。"
        "画像不依赖单条数据下结论，而是看多个来源之间是否形成一致的节奏："
        "日历反映你对时间的安排方式，通讯录反映你维护关系的规模，"
        "相册与文件反映你保存记忆和处理事务的习惯，应用使用时长则反映注意力分配。"
    )
    lines.append(
        "从时间安排看，日程密度与应用使用时长可以互相印证：日程越清晰的人，"
        "往往越倾向于把手机当作执行工具；日程越灵活的人，越可能把手机当作即时连接和娱乐入口。"
        "从关系维护看，通讯录规模只是外圈边界，真正影响关系质量的是你是否愿意持续投入，"
        "这部分需要结合后续的对话与主动表达继续观察，而不是由设备数据单独决定。"
    )
    lines.append(
        "从生活痕迹看，相册和本地文件的摘要说明你如何保存重要瞬间与工作资料，"
        "它们共同构成手机里的“个人档案馆”。应用使用时长则更像一面镜子，"
        "把你每天真实花掉的时间排序呈现出来；建议定期回看这份列表，"
        "确认排名靠前的应用是否真的符合你当下最想投入的方向。"
    )
    lines.append(
        "需要强调的是，这份画像只做描述与解释，不做评分、不排序、也不会自动改变你的匹配状态。"
        "设备数据仅作为你了解自己的参考材料，你可以随时重新生成、修改姓名住址，"
        "或者一键删除整份设备画像，删除后对应的手机数据摘要也会一并清除。"
    )
    lines.append(
        "还需要提醒的是，手机数据只是生活的一个切面，它擅长呈现“什么时候在做什么”，"
        "却不擅长解释“为什么这样做”。因此在使用这份画像时，建议把数据当作自我觉察的起点："
        "看到日程密集时，可以追问自己是否真正享受这种充实；看到某个应用时长靠前时，"
        "可以分辨它是必要的工具、情绪出口还是无意识的习惯；看到相册地点集中时，"
        "可以想想是否想给常走的路线之外留一点新鲜空间。设备画像不会替你下结论，"
        "也不会把你简化成几个数字，它更希望帮助你更具体地看见自己的日常。"
    )
    lines.append(
        "如果需要更完整的画像，可以逐项补齐尚未授权的数据来源；"
        "如果担心隐私，也可以只保留你愿意分享的部分。每一次重新生成都会按照当前授权重新计算，"
        "去掉未授权来源的摘要；删除操作则会彻底清空这份记录，重新授权后再采集会生成新的画像。"
    )
    lines.append("")
    lines.append("九、数据边界与授权说明")
    lines.append(
        "本画像遵循最小化原则：只保存你逐项授权来源的统计摘要。"
        "具体来说，日历只保留事件数量、忙碌天数与少量标题样本；"
        "短信只保留消息数量、发送方数量与高频关键词；"
        "通讯录只保留联系人数量以及你同意读取的“我的名片”姓名住址；"
        "本地文件只保留数量、类型与少量文件名样本；"
        "相册只保留照片视频数量、时间范围与地点摘要；"
        "应用使用时长只保留应用名称与分钟数。"
    )
    lines.append(
        "以下内容不会被上传或保存：短信原文与号码、联系人姓名与电话、照片和视频文件、"
        "本地文件正文、精确 GPS 轨迹、以及任何未授权来源的数据。"
        "你可以在此页面随时取消某一项授权并重新生成画像，"
        "被取消授权的来源会从画像和摘要中移除；也可以删除整份画像以清空全部设备数据。"
    )

    return "\n".join(lines)


class DeviceProfileService:
    async def get_profile(
        self, db: AsyncSession, user_id: int
    ) -> DeviceProfileGetResponse:
        row = await db.scalar(
            select(UserDeviceProfile).where(UserDeviceProfile.user_id == user_id)
        )
        if row is None:
            return DeviceProfileGetResponse(profile=None)
        return DeviceProfileGetResponse(profile=self._to_response(row))

    async def put_profile(
        self, db: AsyncSession, user_id: int, payload: DeviceProfilePutRequest
    ) -> DeviceProfileResponse:
        consents, facts = normalize_payload(payload)
        profile_text = compose_device_profile_text(consents, facts)
        now = datetime.now(UTC)

        row = await db.scalar(
            select(UserDeviceProfile).where(UserDeviceProfile.user_id == user_id)
        )
        if row is None:
            user = await db.scalar(select(User).where(User.id == user_id))
            if user is None:
                raise ValueError("User not found")
            row = UserDeviceProfile(
                user_id=user_id,
                consents=consents,
                facts=facts,
                profile_text=profile_text,
                generated_at=now,
                updated_at=now,
            )
            db.add(row)
        else:
            row.consents = consents
            row.facts = facts
            row.profile_text = profile_text
            row.generated_at = now
            row.updated_at = now
        await db.commit()
        await db.refresh(row)
        return self._to_response(row)

    async def delete_profile(self, db: AsyncSession, user_id: int) -> None:
        row = await db.scalar(
            select(UserDeviceProfile).where(UserDeviceProfile.user_id == user_id)
        )
        if row is not None:
            await db.delete(row)
            await db.commit()

    @staticmethod
    def _to_response(row: UserDeviceProfile) -> DeviceProfileResponse:
        return DeviceProfileResponse(
            user_id=row.user_id,
            consents=dict(row.consents or {}),
            facts=dict(row.facts or {}),
            profile_text=row.profile_text or "",
            generated_at=row.generated_at,
            updated_at=row.updated_at,
        )


device_profile_service = DeviceProfileService()
