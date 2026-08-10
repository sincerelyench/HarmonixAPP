# WeChat Mini Program — AI Tab（四模式）

小程序 AI Tab 与 iOS `UnifiedChatView` / Web `Discover` 对齐，入口为 `miniprogram/pages/discover/`（`app.json` tabBar 第一项「专属AI」）。

## 能力

| 模式 | 文案 | API | 语音 |
|------|------|-----|------|
| archive | 完善档案 | `POST /user/onboard-chat` SSE | 「通话」→ 陪聊 (`companion`)；档案未完成由 companion 软引导建档 |
| companion | 陪伴 | `POST /companion/chat` SSE | 「通话」→ 陪聊；输入栏旁 → 倾听记录 |
| plan | 提升计划 | `GET/POST /improvement/*` + `PATCH /improvement/tasks/{id}` | 无实时语音（文字教练 + 任务打卡） |
| ideal_girlfriend | 理想对象* | `GET/PUT /ideal-girlfriend/profile`、`POST /photo`、SSE `/chat` | 文字为主；先建档再互动；\*chip/标题随 `users.gender`（男→女友/女→男友/其他→对象） |

默认模式：`onboarding_stage` 未完成 → 完善档案；已完成 → 陪伴。

档案 UI：onboarding / AI「完善档案」展示六个维度进度（工作身份、关系愿景、冲突处理、生活价值观、家庭时间线、自我觉察）；后端 `covered_topics` 驱动覆盖与 nudge；AI 每次只问一个未覆盖问题。

提升计划：确认后展示练习任务列表与进度；用户可点选完成（确定性 PATCH，不伪造进度）。

虚拟理想对象（mode key `ideal_girlfriend`）：先填写描述 + 性格（标签/文本），可选 `chooseMedia` 上传形象参考照片，保存后再 SSE 对话；不是固定人设。文案/人设随当前用户性别切换。建档编辑时隐藏对话区与输入栏；四段 mode chip 字号约 `28rpx`（大于底部 Tab `26rpx`）并均分防溢出；ha2 导航标题约 `36rpx`（自定义 nav-bar）。

语音路径（微信无 Doubao realtime WS）：`POST /voice/session/open` → `RecorderManager` mp3 → `POST /ai/speech-to-text` → `POST /voice/text-turn` SSE。「我说完了」结束本轮并保持会话，不关闭 overlay。倾听记录模式下 text-turn 会返回总结+理解加深+共情反馈；档案维度新增时短暂 tip「对你的「某方面」了解增加了」。ASR 解析优先完整 `result.text`，避免与 `utterances` 拼接造成重复；客户端再做一次 normalize。

## API Base

`miniprogram/config.ts`:

- 默认（develop/trial/release）：`https://yqchen.blog/ha/api/v1`
- 本地后端：DevTools 控制台执行  
  `wx.setStorageSync('harmonix_api_base', 'http://127.0.0.1:8000/ha/api/v1')`  
  并勾选「不校验合法域名」

## 微信开发者工具本地验证

1. 打开「微信开发者工具」→ 导入项目，目录选仓库内 `miniprogram/`（不要选仓库根目录）
2. AppID：公共配置为 `touristappid`（可直接编译预览）。真机/上传在 `project.private.config.json` 覆盖为真实 AppID（当前团队调试可用 `wx6c4ac2c15f287956`）。**禁止**使用无效占位符 `__LOCAL_WECHAT_APPID__`，否则项目无法启动
2b. WechatSI：根包未授权时不要写 `plugins`（会启动失败）。**ha2**（`projects/miniprogram`）在公众平台已添加「微信同声传译」`wx069ba97219f66d99` 后，`app.json` 已声明 `0.3.5`；请用 private 真实 AppID 打开以启用陪聊/倾听流式字幕
3. 详情 → 本地设置：勾选「不校验合法域名、web-view（业务域名）、TLS 版本以及 HTTPS 证书」
4. 编译后应落在 AI Tab：可见四 chip「完善档案 / 陪伴 / 提升计划 / 理想女友|理想男友|理想对象」（随性别）
5. 冒烟：
   - 文字发送出现流式回复
   - 档案未完成时默认「完善档案」；完成后默认「陪伴」
   - 提升计划：多聊 →「确认提升计划」→ 出现任务列表并可打卡
   - 理想对象模式：保存档案（描述+性格）→ 再对话；上传失败需显式 toast；男用户 chip 为理想女友、女用户为理想男友
   - ha2：无右上角通话；输入旁麦图标 + 下方「陪聊|倾听」；录音中实时字幕；倾听「我说完了」后总结反馈
   - 底部仅 3 个 Tab：`专属AI | 合拍|心动 | 我的`（无 heartbeat 显示「合拍」，有 heartbeat 显示「心动」）
   - 顶部模式 chip 字号大于底部 Tab 标签；理想对象建档表单字段间距正常、照片有缩略图，编辑中不与输入栏叠压
6. 上传：需真实 AppID + 上传权限；本仓库不代传

## 实时字幕与了解提示

- 倾听 / 陪聊：优先 WechatSI **interim 实时上屏**（ha2 字幕在输入框上方）；松手 /「我说完了」后确认最终结果（空则文件 ASR）。
- 插件不可用（touristappid、未在后台授权、配额等）时诚实回退：录音中仅显示「正在聆听…」，结束后再走文件 ASR；**不会**伪造识别文字。
- 完善档案 / 陪伴 / 倾听：不再常驻六维 checklist；仅当 `covered_topics` 新增时短暂提示「对你的「某方面」了解增加了」。

## 图标按钮

见仓库内 `miniprogram/pages/discover/` 样式与图标类名约定。
