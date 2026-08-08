# WeChat Mini Program — AI Tab（三模式）

小程序 AI Tab 与 iOS `UnifiedChatView` / Web `Discover` 对齐，入口为 `miniprogram/pages/discover/`（`app.json` tabBar 第一项「AI」）。

## 能力

| 模式 | 文案 | API | 语音 |
|------|------|-----|------|
| archive | 完善档案 | `POST /user/onboard-chat` SSE | 「通话」→ 陪聊 (`companion`)；档案未完成由 companion 软引导建档 |
| companion | 陪伴 | `POST /companion/chat` SSE | 「通话」→ 陪聊；输入栏旁 → 倾听记录 |
| plan | 吸引力提升 | `GET/POST /improvement/*` | 无实时语音（文字教练） |

默认模式：`onboarding_stage` 未完成 → 完善档案；已完成 → 陪伴。

档案 UI：onboarding / AI「完善档案」展示六个维度进度（工作身份、关系愿景、冲突处理、生活价值观、家庭时间线、自我觉察）；后端 `covered_topics` 驱动覆盖与 nudge；AI 每次只问一个未覆盖问题。

语音路径（微信无 Doubao realtime WS）：`POST /voice/session/open` → `RecorderManager` mp3 → `POST /ai/speech-to-text` → `POST /voice/text-turn` SSE。「我说完了」结束本轮并保持会话，不关闭 overlay。倾听记录模式下 text-turn 会返回总结+理解加深+共情反馈；档案维度新增时短暂 tip「对你的「某方面」了解增加了」。ASR 解析优先完整 `result.text`，避免与 `utterances` 拼接造成重复；客户端再做一次 normalize。

## API Base

`miniprogram/config.ts`：

- 默认（develop/trial/release）：`https://yqchen.blog/ha/api/v1`
- 本地后端：DevTools 控制台执行  
  `wx.setStorageSync('harmonix_api_base', 'http://127.0.0.1:8000/ha/api/v1')`  
  并勾选「不校验合法域名」

## 微信开发者工具本地验证

1. 打开「微信开发者工具」→ 导入项目，目录选仓库内 `miniprogram/`（不要选仓库根目录）
2. AppID：公共配置为 `touristappid`（可直接编译预览）。真机/上传在 `project.private.config.json` 覆盖为真实 AppID（当前团队调试可用 `wx6c4ac2c15f287956`）。**禁止**使用无效占位符 `__LOCAL_WECHAT_APPID__`，否则项目无法启动
2b. WechatSI：默认 **不要** 写进 `app.json` `plugins`（未授权会整包启动失败）。需要流式字幕时先在公众平台添加插件 `wx069ba97219f66d99`，再合并 `app.plugins.wechatSI.example.json`
3. 详情 → 本地设置：勾选「不校验合法域名、web-view（业务域名）、TLS 版本以及 HTTPS 证书」
4. 编译后应落在 AI Tab：可见三 chip「完善档案 / 陪伴 / 吸引力提升」
5. 冒烟：
   - 文字发送出现流式回复
   - 档案未完成时默认「完善档案」；完成后默认「陪伴」
   - 吸引力提升：多聊 → 出现「确认提升计划」→ 进入 coaching
   - 「通话」/倾听：录音中应出现实时字幕（WechatSI 已授权时）；「我说完了」→ ASR 文本无整段重复 → AI 回复且会话不退出
   - 右上角通话为电话图标、麦为麦克风图标（非「通话」文字 / emoji）
   - 底部仅 3 个 Tab：`AI | 合拍|心动 | 我的`（无 heartbeat 显示「合拍」，有 heartbeat 显示「心动」）
   - 顶部模式 chip 字号大于底部 Tab 标签
6. 上传：需真实 AppID + 上传权限；本仓库不代传

## 实时字幕与了解提示

- 倾听 / 陪聊 overlay：优先使用微信同声传译插件（`WechatSI`）做 **interim 实时上屏**；松手 /「我说完了」后确认最终结果（插件 `result`，空则用临时录音走 Doubao `/ai/speech-to-text`）。
- 插件不可用（touristappid、未在后台授权、配额等）时诚实回退：录音中仅显示「正在聆听…」，结束后再走文件 ASR；**不会**伪造识别文字。
- 完善档案 / 陪伴 / 倾听：不再常驻六维 checklist；仅当 `covered_topics` 新增时短暂提示「对你的「某方面」了解增加了」。

## 图标按钮

- AI Tab 右上角「通话」为电话图标按钮（`aria-label="通话"`），非文字；进入 overlay 后可切换「陪聊 / 倾听记录」。
- 根包 `miniprogram/`：语音 overlay 麦按钮 / 输入栏「倾听记录」入口为麦克风图标；onboarding 按住说话同为麦图标。
- ha2 `projects/miniprogram/`：输入栏不再放麦/录；语音入口合并到右上角通话；overlay 内陪聊保留麦，倾听隐藏麦。

## Tab 互斥（合拍 ↔ 心动）

- 与 L1 / iOS 一致：底部只显示一个中间入口，默认「合拍」；任一 match `status === 'heartbeat'` 后改为「心动」。
- `custom-tab-bar` 按 `store.hasHeartbeat` 切换文案与目标页；`matches` / `chat` 在 `onShow` 会互相 redirect，避免双 Tab 并存。

## 平台缺口（诚实）

- 无 Doubao 实时双工 / TTS 打断；语音是 ASR + text-turn 近似（实时字幕依赖 WechatSI，非 Doubao streaming）
- 若后续接 TTS，默认音色须与 iOS 一致：`zh_female_vv_jupiter_bigtts`（backend `DOUBAO_REALTIME_TTS_SPEAKER`）
- 正式环境需在公众平台配置 request / uploadFile 合法域名：`https://yqchen.blog`
- 使用实时字幕前：小程序后台「插件管理」添加「微信同声传译」（`wx069ba97219f66d99`）；真机用 `project.private.config.json` 真实 AppID
- 若服务端已配置 `WECHAT_APP_ID`，develop 模式的 demo openid 登录会失败，需真 `wx.login` code
