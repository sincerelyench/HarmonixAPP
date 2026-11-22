"""Authenticity sections shown on 我的.

Statuses are 「未提交」 or 「已提交待审」. Photos become 「比对通过」 only when
a face-compare service wrote the confirmation note. An older auto-approved
row does not count.
"""

from __future__ import annotations

from dataclasses import dataclass

PHOTO_MIN = 1
PHOTO_MAX = 15

EXAMPLE_NOTE = "下面是示意，不是官方页面截图。按钮名称以你打开 App 或网站时看到的为准。"


PERSON_MATCH_NOTE = "人脸比对确认是同一人"


@dataclass(frozen=True)
class StoredDoc:
    doc_type: str
    status: str
    doc_id: str = ""
    reviewer_note: str = ""
    file_name: str = ""


def _active(docs: list[StoredDoc], doc_type: str) -> int:
    return sum(1 for doc in docs if doc.doc_type == doc_type and doc.status != "rejected")


def _pending(ok: bool) -> str:
    return "已提交待审" if ok else "未提交"


def _person_matched(docs: list[StoredDoc]) -> bool:
    return any(
        doc.doc_type in {"photo", "photo_liveness"}
        and doc.status == "approved"
        and doc.reviewer_note.startswith(PERSON_MATCH_NOTE)
        for doc in docs
    )


def section_status(docs: list[StoredDoc], section_id: str) -> str:
    photos = _active(docs, "photo")
    if section_id == "photos":
        ready = PHOTO_MIN <= photos <= PHOTO_MAX and _active(docs, "photo_liveness") > 0
        if not ready:
            return "未提交"
        if _person_matched(docs):
            return "比对通过"
        return "已提交待审"
    if section_id == "work":
        return _pending(
            _active(docs, "work_wecom") > 0
            or _active(docs, "work_badge") > 0
            or _active(docs, "work_social_security") > 0
        )
    if section_id == "property":
        return _pending(_active(docs, "property_certificate") > 0)
    if section_id == "appearance":
        return _pending(_active(docs, "appearance") > 0)
    if section_id == "vehicle":
        return _pending(_active(docs, "vehicle_license") > 0)
    if section_id == "education":
        return _pending(_active(docs, "education_chsi") > 0 and _active(docs, "education_chsi_code") > 0)
    if section_id == "identity":
        return _pending(_active(docs, "id_card") > 0 and _active(docs, "id_face") > 0)
    if section_id == "marriage":
        return _pending(_active(docs, "marriage") > 0)
    if section_id == "income":
        return _pending(
            _active(docs, "income_tax_record") > 0 and _active(docs, "income_tax_detail") > 0
        )
    return "未提交"


def _slot(
    key: str,
    label: str,
    accept: str,
    doc_type: str,
    docs: list[StoredDoc],
    *,
    action: str,
    guide: str,
) -> dict[str, object]:
    count = _active(docs, doc_type)
    files = [
        {"id": doc.doc_id, "name": doc.file_name or "已保存的文件", "kind": _file_kind(doc.doc_type)}
        for doc in docs
        if doc.doc_type == doc_type and doc.status != "rejected" and doc.doc_id
    ]
    return {
        "key": key,
        "label": label,
        "accept": accept,
        "doc_type": doc_type,
        "present": count > 0,
        "file_name": f"已保存 {count} 份" if count else "",
        "files": files,
        "action": action,
        "guide": guide,
    }


def _file_kind(doc_type: str) -> str:
    if doc_type in {
        "photo",
        "work_wecom",
        "work_badge",
        "property_certificate",
        "appearance",
        "vehicle_license",
    }:
        return "image"
    if doc_type in {"photo_liveness", "video"}:
        return "video"
    return "file"


def build_sections(docs: list[StoredDoc]) -> list[dict[str, object]]:
    photos = _active(docs, "photo")
    matched = _person_matched(docs)
    return [
        {
            "id": "photos",
            "title": "照片",
            "summary": (
                "比对服务确认这些生活照片和本人录像是同一人。这些照片可以使用。"
                if matched
                else "最多 15 张，至少 1 张。建议用这些照片体现自己的生活。比对确认是本人之后，这些照片才能使用。没有比对服务时不会标成已通过。"
            ),
            "status": section_status(docs, "photos"),
            "steps": [
                "选择 1 到 15 张照片。日常、出行、和朋友、兴趣都可以，不要只有同一角度的证件照。",
                "打开摄像头，录一段能看清正脸的短录像。",
                "录像和照片一起提交。少于 1 张、多于 15 张，或没有录像，这一项保持未提交。",
            ],
            "submit": ["生活照片 1–15 张", "一段本人录像"],
            "example_title": "张数",
            "example_lines": [f"已提交 {photos} 张，上限 {PHOTO_MAX} 张"],
            "example_note": "没有比对服务时，这里不会出现「比对通过」，照片也不能使用。",
            "photo_count": photos,
            "photo_max": PHOTO_MAX,
            "slots": [
                _slot(
                    "photos", "生活照片", "image", "photo", docs,
                    action="选择要使用的生活照片",
                    guide="这一步只收照片，1 到 15 张。用日常、出行、和朋友、兴趣的照片体现自己的生活。照片要等本人录像比对确认是同一人之后才能使用。没有比对服务时不会标成已通过。",
                ),
                _slot(
                    "photoLiveness", "本人录像", "video", "photo_liveness", docs,
                    action="打开摄像头，录一段用来比对的录像",
                    guide="必须打开前置摄像头现录，不能从相册选一段旧视频。录像和上面的照片放在一起比对。没有人脸比对服务时，交齐也只是待审，照片不能当作已核验可用。",
                ),
            ],
        },
        {
            "id": "work",
            "title": "工作认证",
            "summary": "用企业微信、工牌或社保其中一种或多种来提交。没有接到这些系统的自动核验。",
            "status": section_status(docs, "work"),
            "steps": [
                "企业微信：打开企业微信，进入自己的个人信息，截一张能看清姓名和所在企业的图。",
                "工牌：拍摄工牌，能看清姓名和单位。",
                "社保：上传社保参保证明或参保记录，能看清姓名和参保单位。",
            ],
            "submit": ["以上材料至少一种"],
            "example_title": "可以提交的材料",
            "example_lines": ["企业微信个人信息", "工牌", "社保参保证明"],
            "example_note": EXAMPLE_NOTE,
            "photo_count": None,
            "photo_max": None,
            "slots": [
                _slot(
                    "workWecom", "企业微信", "image", "work_wecom", docs,
                    action="提交企业微信个人信息截图",
                    guide="打开企业微信，进入自己的个人信息，截一张能看清姓名和所在企业的图。三种里至少交一种。",
                ),
                _slot(
                    "workBadge", "工牌", "image", "work_badge", docs,
                    action="拍摄工牌",
                    guide="拍工牌，能看清姓名和单位。可以和企业微信或社保一起交，也可以只交这一张。",
                ),
                _slot(
                    "workSocial", "社保", "file", "work_social_security", docs,
                    action="上传社保参保证明",
                    guide="上传社保参保证明或参保记录，能看清姓名和参保单位。",
                ),
            ],
        },
        {
            "id": "property",
            "title": "房产认证",
            "summary": "上传房产证照片。没有不动产登记核验，提交后是待审。",
            "status": section_status(docs, "property"),
            "steps": ["拍摄或上传房产证，能看清权利人和坐落。"],
            "submit": ["房产证照片"],
            "example_title": "房产证上希望能看清",
            "example_lines": ["权利人", "坐落"],
            "example_note": EXAMPLE_NOTE,
            "photo_count": None,
            "photo_max": None,
            "slots": [
                _slot(
                    "property", "房产证", "image", "property_certificate", docs,
                    action="拍摄房产证",
                    guide="只收房产证照片，要能看清权利人和坐落。没有不动产登记核验。",
                )
            ],
        },
        {
            "id": "appearance",
            "title": "外貌认证",
            "summary": "上传一张能看清当前样貌的照片。没有自动容貌打分，提交后是待审。",
            "status": section_status(docs, "appearance"),
            "steps": ["上传一张近期、能看清五官的照片。"],
            "submit": ["当前样貌照片"],
            "example_title": "",
            "example_lines": [],
            "example_note": "",
            "photo_count": None,
            "photo_max": None,
            "slots": [
                _slot(
                    "appearance", "样貌照片", "image", "appearance", docs,
                    action="上传近期样貌照片",
                    guide="一张能看清当前五官的照片。不打容貌分。照片真人比对在「照片」那一项，不在这里。",
                )
            ],
        },
        {
            "id": "vehicle",
            "title": "车产认证",
            "summary": "上传车辆行驶证照片。没有车管所核验，提交后是待审。",
            "status": section_status(docs, "vehicle"),
            "steps": ["拍摄或上传行驶证，能看清号牌号码和所有人。"],
            "submit": ["行驶证照片"],
            "example_title": "行驶证上希望能看清",
            "example_lines": ["号牌号码", "所有人"],
            "example_note": EXAMPLE_NOTE,
            "photo_count": None,
            "photo_max": None,
            "slots": [
                _slot(
                    "vehicle", "行驶证", "image", "vehicle_license", docs,
                    action="拍摄行驶证",
                    guide="只收行驶证照片，要能看清号牌号码和所有人。没有车管所核验。",
                )
            ],
        },
        {
            "id": "education",
            "title": "学历认证",
            "summary": "按学信网的常见做法，提交《教育部学历证书电子注册备案表》和表上的在线验证码。这里没有接上学信网，提交后是待审。",
            "status": section_status(docs, "education"),
            "steps": [
                "打开中国高等教育学生信息网 www.chsi.com.cn，或打开「学信网」App，登录后进入学信档案。",
                "在学历查询里找到《教育部学历证书电子注册备案表》。中间如果还有一层入口，以你打开后看到的名称为准，找到这份备案表或表上的在线验证码即可。",
                "申请并打开备案表。在线验证码印在这份备案表上。两样都要交：备案表，以及这个验证码。",
            ],
            "submit": ["备案表（PDF 或能看清全文的截图、照片）", "备案表上的在线验证码"],
            "example_title": "备案表示意",
            "example_lines": [
                "教育部学历证书电子注册备案表",
                "姓名：……",
                "学历证书编号：……",
                "在线验证码：1234567890AB",
            ],
            "example_note": EXAMPLE_NOTE,
            "photo_count": None,
            "photo_max": None,
            "slots": [
                _slot(
                    "educationFile", "学历备案表", "file", "education_chsi", docs,
                    action="上传《教育部学历证书电子注册备案表》",
                    guide="交 PDF，或一张能看清全文的截图、照片。这不是普通毕业证照片。",
                ),
                _slot(
                    "educationCode", "在线验证码", "text", "education_chsi_code", docs,
                    action="填写备案表上的在线验证码",
                    guide="验证码在你刚拿到的备案表上。只填这串码，不要另写一份说明。",
                ),
            ],
        },
        {
            "id": "identity",
            "title": "身份证实名认证",
            "summary": "先上传身份证，再打开摄像头做人脸识别。没有接上身份证核验和活体检测，两样都提交后仍是待审，不会变成已通过。",
            "status": section_status(docs, "identity"),
            "steps": [
                "上传身份证人像面，能看清姓名和公民身份号码。",
                "打开摄像头，拍一张正脸或录一段正对镜头的短视频，作为人脸材料。",
            ],
            "submit": ["身份证人像面", "人脸照片或录像"],
            "example_title": "",
            "example_lines": [],
            "example_note": "没有核验服务时，不会显示已通过。",
            "photo_count": None,
            "photo_max": None,
            "slots": [
                _slot(
                    "idCard", "身份证人像面", "image", "id_card", docs,
                    action="先上传身份证人像面",
                    guide="拍或上传人像面，能看清姓名和公民身份号码。先做这一步，再做人脸。",
                ),
                _slot(
                    "idFace", "人脸识别", "camera", "id_face", docs,
                    action="再打开摄像头做人脸识别",
                    guide="必须打开前置摄像头拍正脸，不能从相册选。没有身份证核验和活体检测，两步都交了也只是待审。",
                ),
            ],
        },
        {
            "id": "marriage",
            "title": "婚姻状态认证",
            "summary": "上传能说明当前婚姻状态的材料。没有民政核验，提交后是待审。",
            "status": section_status(docs, "marriage"),
            "steps": ["上传你愿意提交的婚姻状态材料，例如婚姻登记材料的照片或扫描件。"],
            "submit": ["婚姻状态材料"],
            "example_title": "",
            "example_lines": [],
            "example_note": "",
            "photo_count": None,
            "photo_max": None,
            "slots": [
                _slot(
                    "marriage", "婚姻状态材料", "file", "marriage", docs,
                    action="上传婚姻状态材料",
                    guide="上传你愿意提交的婚姻登记材料照片或扫描件。没有民政核验。",
                )
            ],
        },
        {
            "id": "income",
            "title": "收入认证",
            "summary": "从「个人所得税」App 提交两类文件：纳税记录，以及收入纳税明细。文件上要能看清纳税人名称、记录期间、收入合计、纳税金额。没有税务核验，两份都提交后才是待审。",
            "status": section_status(docs, "income"),
            "steps": [
                "打开「个人所得税」App 并登录。",
                "在首页或办税功能中找到「纳税记录」和「收入纳税明细」。这两个是功能名称；中间如果还有一层入口，以你打开 App 后实际看到的文案为准。",
                "打开「纳税记录」，查看或开具一段时间的记录并保存。",
                "打开「收入纳税明细」，查询同一段时间的明细并保存。",
            ],
            "submit": [
                "纳税记录",
                "收入纳税明细（也有人叫收入纳税证明，请提交这份明细）",
                "两份都能看清：纳税人名称、记录期间、收入合计、纳税金额",
            ],
            "example_title": "文件上应有的内容（示意）",
            "example_lines": [
                "纳税人名称：张三",
                "记录期间：2024年1月—2024年12月",
                "收入合计：120000.00 元",
                "纳税金额：3480.00 元",
            ],
            "example_note": EXAMPLE_NOTE,
            "photo_count": None,
            "photo_max": None,
            "slots": [
                _slot(
                    "incomeTaxRecord", "纳税记录", "file", "income_tax_record", docs,
                    action="上传「个人所得税」App 里的纳税记录",
                    guide="只收「纳税记录」这一份。上面要能看清纳税人名称、记录期间、收入合计、纳税金额。",
                ),
                _slot(
                    "incomeTaxDetail", "收入纳税明细", "file", "income_tax_detail", docs,
                    action="上传「个人所得税」App 里的收入纳税明细",
                    guide="只收「收入纳税明细」，不要用别的收入证明代替。两份都交了才是待审。下面的四行是示意，不是税务截图。",
                ),
            ],
        },
    ]
