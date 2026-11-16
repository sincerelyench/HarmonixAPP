# WeChat Mini Program — AI Tab（四模式）

小程序 AI Tab 与 iOS `UnifiedChatView` / Web `Discover` 对齐，入口为 `miniprogram/pages/discover/`（`app.json` tabBar 第一项「专属AI」）。

## 能力

| 模式 | 文案 | API | 语音 |
|------|------|-----|------|
| archive | 完善档案 | `POST /user/onboard-chat` SSE | 文字，或「对话」：按住说一轮，助手用豆包音色开口回答 |
| companion | 陪伴 | `POST /companion/chat` SSE | 同上。没有「把一段语音转成输入框文字」 |
| plan | 提升计划 | `GET/POST /improvement/*` + `PATCH /improvement/tasks/{id}` | 同样可文字或对话；任务打卡仍是点选 |
| ideal_girlfriend | 理想对象* | `GET/PUT /ideal-girlfriend/profile`、`POST/DELETE /photo`、SSE `/chat` | 建档后可文字或对话；\*chip/标题随 `users.gender`（男→女友/女→男友/其他→对象） |

默认模式：`onboarding_stage` 未完成 → 完善档案；已完成 → 陪伴。

档案 UI：onboarding / AI「完善档案」展示六个维度进度（工作与日常、理想关系、处理矛盾、生活方式与价值观、家庭与婚姻期待、自我认识；对齐后端 `TOPIC_LABELS_ZH`）；后端 `covered_topics` 驱动覆盖与 nudge；AI 每次只问一个未覆盖问题。

提升计划：进入时先展示计划导读（为何选 / 怎么执行 / 完成后好处，来自 `rationale` / `how_to_execute` / `expected_outcomes`，可收起）；确认后展示练习任务列表与进度；用户可点选完成（确定性 PATCH，不伪造进度）。

虚拟理想对象（mode key `ideal_girlfriend`）：先填写描述 + 性格（标签/文本），可选 `chooseMedia` 上传形象参考照片（COS/MinIO HTTPS URL），保存后以照片为虚拟人头像进入 SSE 对话。v1「根据照片」= 头像展示 + prompt 外貌参考（非真人、非换脸）。文案/人设随当前用户性别切换。建档编辑时隐藏对话区与输入栏；表单必须用**固定高度** `scroll-view`（`height:0; flex:1`）才能上下滑动，摘要描述不要 2 行截断；四段 mode chip 字号约 `28rpx`（大于底部 Tab `26rpx`）并均分防溢出；ha2 导航标题约 `36rpx`（自定义 nav-bar）。

输入只有两种：文字发送，或「对话」。对话是按住说一轮（整段录音 → `/ai/speech-to-text`），助手按当前模式流式回复，再用 `POST /ai/text-to-speech` 播放豆包音色（男用户听维维，女用户听云舟；服务端把 jupiter id 映射成 HTTP uranus）。不提供「语音输入一段文字」：没有边说边出字、没有把识别结果填进输入框、没有单独的倾听录音页。微信小程序不做 Doubao realtime 双工。档案维度新增时仍有短暂 tip。

## API Base

`miniprogram/config.ts`:

- **develop / trial / release 默认**：`https://yqchen.blog/ha/api/v1`
- 本机覆盖：`wx.setStorageSync('harmonix_api_base', 'http://127.0.0.1:8000/ha/api/v1')`，并勾选「不校验合法域名」
- 顶栏状态：`助手可用` / `兼容模式` / `助手不可用`（LLM 探针失败）/ **`后端未接通`**（请求无响应）
- 真机必须在公众平台把 `yqchen.blog` 配进 request 合法域名。`http://8.216.53.29` 不能作为合法域名，体验版会直接失败。

## 隐私合规（微信审核）

- 协议页：`pages/legal/legal?doc=terms` / `?doc=privacy`（包内正文，覆盖邮箱/微信账号、昵称、对话、认证等）
- Intro Step4 同意弹窗须勾选两份协议；`harmonix_privacy_accepted=1` 后才 `wx.login` / 提交昵称等资料
- 「我的」可再次打开协议；可选托管：`https://yqchen.blog/ha/legal/privacy.html`（需部署 `frontend/public/legal/`）

## 微信开发者工具本地验证

1. 打开「微信开发者工具」→ 导入项目，目录选仓库内 `miniprogram/`（不要选仓库根目录）
2. AppID：公共配置为 `touristappid`（可直接编译预览）。真机/上传在 `project.private.config.json` 覆盖为真实 AppID（当前团队调试可用 `wx6c4ac2c15f287956`）。**禁止**使用无效占位符 `__LOCAL_WECHAT_APPID__`，否则项目无法启动
2b. 根包不再声明 WechatSI。对话是按住说一轮，回复用豆包音色。ha2 仍声明 `plugins.WechatSI`
3. 详情 → 本地设置：勾选「不校验合法域名、web-view（业务域名）、TLS 版本以及 HTTPS 证书」
4. 编译后应落在 AI Tab：可见四 chip「完善档案 / 陪伴 / 提升计划 / 理想女友|理想男友|理想对象」（随性别）
5. 冒烟：
   - 文字发送出现流式回复
   - 档案未完成时默认「完善档案」；完成后默认「陪伴」
   - 提升计划：计划导读（why/how/benefits）→「确认计划」→ 今日任务 / 全部任务并可打卡
   - 理想对象模式：保存档案（描述+性格）→ 再对话；上传失败需显式 toast；男用户 chip 为理想女友、女用户为理想男友
   - 根包输入旁是「对话」：按住说，松开后助手用声音回答；没有语音转文字
   - 底部 4 个 Tab：`专属AI | 合拍 | 心动 | 我的`（临时双中栏；双方确认后跳转心动）
   - 顶部模式 chip 字号大于底部 Tab 标签；理想对象建档表单字段间距正常、照片有缩略图，编辑中不与输入栏叠压
6. 上传：需真实 AppID + 上传权限；本仓库不代传

## 了解提示

- 根包没有实时字幕，也没有「语音转文字」输入。对话按住说完一轮后，识别结果作为一条用户消息发出，助手回复再用豆包声音播放。
- ha2 仍可用 WechatSI 短 chunk 字幕，见 `docs/ha2-miniprogram.md`。
- 完善档案：副标题下常驻六维进度芯片（covered ✓ / pending，文案对齐 `TOPIC_LABELS_ZH`）；`covered_topics` 新增时另有短暂 tip「对你的「某方面」了解增加了」。

## 图标按钮

见仓库内 `miniprogram/pages/discover/` 样式与图标类名约定。
