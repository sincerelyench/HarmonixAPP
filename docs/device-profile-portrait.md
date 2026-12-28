# 手机数据个人画像（Device Profile Portrait）

## 目标

用户逐项授权手机数据后，采集**聚合摘要**并写出一份几千字的个人画像，记录：

- 姓名、住址（用户确认或同意后从通讯录“我的名片”读取）
- 日历、短信、通讯录、本地文件、相册的摘要
- 各 App 的使用时长（App 名称 + 分钟数）

画像只做描述与解释，**不打分、不排序、不改变匹配状态**（`pending → mutual → heartbeat → closed` 不变）。

## 数据最小化与隐私边界

仅保存用户逐项授权来源的统计摘要，**不上传/不保存**：

- 短信原文、号码
- 联系人姓名、电话、备注、头像
- 照片/视频文件内容与精确坐标
- 本地文件正文与路径
- 未授权来源的数据

保存字段（`user_device_profiles`，`backend/app/db/schema.sql`）：

| 字段 | 说明 |
| --- | --- |
| `user_id` | 主键，`users.id` 外键 CASCADE |
| `consents` | 六项授权：`calendar` / `sms` / `contacts` / `files` / `photos` / `app_usage` |
| `facts` | 过滤后的聚合摘要（含 `name`、`home_address`、`app_usage` 等） |
| `profile_text` | 确定性生成的中文画像（≥2000 字） |
| `generated_at` / `updated_at` | 生成/更新时间 |

服务端每次 `PUT` 都按当前 `consents` 重新过滤（`device_profile_service.normalize_payload`），未授权来源的摘要会被丢弃并重新生成画像。

## API（FastAPI，前缀 `/ha/api/v1`）

- `GET /user/device-profile` → `{ "profile": DeviceProfileResponse | null }`
- `PUT /user/device-profile` → `DeviceProfileResponse`
- `DELETE /user/device-profile` → `204`

请求体示例：

```json
{
  "consents": {
    "calendar": true,
    "sms": false,
    "contacts": true,
    "files": false,
    "photos": true,
    "app_usage": true
  },
  "name": "张三",
  "home_address": "北京市朝阳区",
  "platform": "iOS",
  "calendar": {
    "event_count": 12,
    "busy_days": 6,
    "sample_titles": ["周会", "健身"]
  },
  "contacts": {
    "contact_count": 120,
    "self_name": "张三",
    "self_address": "北京市朝阳区"
  },
  "photos": {
    "photo_count": 800,
    "video_count": 120,
    "earliest": "2024-01-01",
    "latest": "2026-12-25",
    "top_locations": ["北京", "上海"]
  },
  "app_usage": [
    { "app_name": "微信", "minutes": 520 },
    { "app_name": "抖音", "minutes": 300 }
  ]
}
```

服务端 `compose_device_profile_text` 确定性生成画像（无 LLM 也可用），字段与篇幅验证见 `backend/tests/test_device_profile_service.py`。

## iOS 实现（`ios/harmonix`）

入口：我的 → 手机数据画像（`ProfileView.swift` → `DeviceProfileView.swift`）。

- 日历：`EventKit`，`requestFullAccessToEvents`（iOS 17+）；读取前后 180 天的事件数量、忙碌天数、最多 8 个标题样本。
- 通讯录：`Contacts`，`requestAccess(for: .contacts)`；统计联系人总数（上限 20000），读取“我的名片”姓名和地址作为姓名/住址默认值。
- 相册：`PhotoKit`，`requestAuthorization(for: .readWrite)`；统计照片/视频数量、最早/最晚拍摄日期，并对最多 4 个高频地点摘要反查城市名；不读取照片画面内容。
- 本地文件：`UIDocumentPickerViewController`，仅读取用户主动选中的文件名/扩展名/数量，不打开文件内容。
- 短信：**iOS 不开放短信数据库读取接口**，UI 明确禁用并说明，无法采集。
- 应用使用时长：iOS 需 `FamilyControls` 特殊授权（Apple 审批）与 `DeviceActivity` 扩展，普通应用不可读取；当前 UI 支持**手动填写** App 名称与分钟数，并诚实说明限制。
- 姓名/住址：文本框可手动修改确认，写入 `facts.name` / `facts.home_address`。
- 删除：确认后 `DELETE /user/device-profile`，清空服务端摘要与画像。

`Info.plist` 权限说明：`NSCalendarsFullAccessUsageDescription`、`NSCalendarsUsageDescription`、`NSContactsUsageDescription`、`NSPhotoLibraryUsageDescription`。

## ha2 Web Today 授权面板

`profile.today_permissions` 新增 `photos` / `files` / `appUsage`（默认 `false`），仅在网页端记录授权，实际读取需原生端/小程序授权后生效。

## Android 接入规范（当前仓库无 Android 工程）

仓库尚无 Android 工程，不虚构实现；接入新工程时按以下权限映射实现同一套 `PUT /user/device-profile` 契约：

| 数据类型 | 权限 / API | 说明 |
| --- | --- | --- |
| 日历 | `READ_CALENDAR` | 统计事件数、忙碌天数、标题样本 |
| 短信 | `READ_SMS` | **受 Google Play 政策限制**（通常仅默认短信应用可获批）；需明确告知并可退化为用户手动填写摘要；只上传计数/发送方数/关键词，不上传原文 |
| 通讯录 | `READ_CONTACTS` | 统计联系人总数；读取“我的名片”需 `READ_CONTACTS` 并取得用户同意 |
| 本地文件 | Storage Access Framework / `MediaStore`（按 Android 版本） | 仅通过系统选择器获取用户主动选择的文件摘要 |
| 相册 | `READ_MEDIA_IMAGES` / `READ_MEDIA_VIDEO`（Android 13+）或 `READ_EXTERNAL_STORAGE` | 仅统计数量、时间范围、地点摘要 |
| 应用使用时长 | `PACKAGE_USAGE_STATS`（特殊权限，需引导用户到系统设置开启）+ `UsageStatsManager` | 普通权限无法读取；只上传 App 名称与分钟数 |

Android 端同样必须逐项授权、最小化上传、支持查看/重新生成/删除，且不改变匹配状态或评分。
