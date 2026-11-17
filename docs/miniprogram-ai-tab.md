# WeChat Mini Program — AI Tab（四模式）

小程序 AI Tab 与 iOS `UnifiedChatView` / Web `Discover` 对齐，入口为 `miniprogram/pages/discover/`（`app.json` tabBar 第一项「专属AI」）。

## 能力

| 模式 | 文案 | API | 语音 |
|------|------|-----|------|
| archive | 完善档案 | `POST /user/onboard-chat` SSE | 主对话麦：陪聊立刻回复；倾听积累后「我说完了」走 text-turn。顶栏图标：正在听 / AI 正在说 |
| companion | 陪伴 | `POST /companion/chat` SSE | 同上。不再用右上角「通话」作为入口 |
| plan | 提升计划 | `GET/POST /improvement/*` + `PATCH /improvement/tasks/{id}` | 同一套麦 + 陪聊\|倾听（文字教练仍在） |
| ideal_girlfriend | 理想对象* | `GET/PUT /ideal-girlfriend/profile`、`POST/DELETE /photo`、SSE `/chat` | 建档后同一套麦 + 陪聊\|倾听；\*chip/标题随 `users.gender` |

默认模式：`onboarding_stage` 未完成 → 完善档案；已完成 → 陪伴。

档案 UI：onboarding / AI「完善档案」展示六个维度进度（工作与日常、理想关系、处理矛盾、生活方式与价值观、家庭与婚姻期待、自我认识；对齐后端 `TOPIC_LABELS_ZH`）；后端 `covered_topics` 驱动覆盖与 nudge；AI 每次只问一个未覆盖问题。

提升计划：进入时先展示计划导读（为何选 / 怎么执行 / 完成后好处，来自 `rationale` / `how_to_execute` / `expected_outcomes`，可收起）；确认后展示练习任务列表与进度；用户可点选完成（确定性 PATCH，不伪造进度）。

虚拟理想对象（mode key `ideal_girlfriend`）：先填写描述 + 性格（标签/文本），可选 `chooseMedia` 上传形象参考照片（COS/MinIO HTTPS URL），保存后以照片为虚拟人头像进入 SSE 对话。v1「根据照片」= 头像展示 + prompt 外貌参考（非真人、非换脸）。文案/人设随当前用户性别切换。建档编辑时隐藏对话区与输入栏；表单必须用**固定高度** `scroll-view`（`height:0; flex:1`）才能上下滑动，摘要描述不要 2 行截断；四段 mode chip 字号约 `28rpx`（大于底部 Tab `26rpx`）并均分防溢出；ha2 导航标题约 `36rpx`（自定义 nav-bar）。

语音路径（微信无 Doubao realtime WS，也没有新的 TTS）：主对话点麦克风才听。陪聊：现有 `VoiceRecorder`（WechatSI 短 chunk 或文件 ASR）→ 当前模式的 chat SSE。倾听：「我说完了」后 `POST /voice/session/open` (`listening_record`) → `POST /voice/text-turn` SSE，结果写回主对话。顶栏图标只有两态：**正在听**（麦开着）、**AI 正在说**（助手流式回复）。全屏语音 overlay 代码还在，入口不再打开它。

## API Base

`miniprogram/config.ts`:

- **develop / trial / release 默认**：`http://8.216.53.29/ha/api/v1`（东京 nginx :80 → FastAPI :18000）
- **本机覆盖**：`wx.setStorageSync('harmonix_api_base', 'http://127.0.0.1:8000/ha/api/v1')`（或 `ssh -N -L 8000:127.0.0.1:18000` 隧道）
- 已存 `https://yqchen.blog/ha/api/v1` 会改写成 FastAPI 默认
- 顶栏状态：空闲时 `问候 · 助手可用` / `兼容模式` / `助手不可用` / **`后端未接通`**；麦开着显示 **正在听**，助手回复中显示 **AI 正在说**

若外网访问 `https://yqchen.blog` TLS 被重置、HTTP 出现阿里云「未备案」拦截页：属云厂商 ICP 限制，**不是**小程序代码问题。当前公网 Harmonix API 走东京 `http://8.216.53.29/ha/api/v1`；本地开发仍可用 `:8000` 隧道/本机后端。

## 隐私合规（微信审核）

- 协议页：`pages/legal/legal?doc=terms` / `?doc=privacy`（包内正文，覆盖邮箱/微信账号、昵称、对话、认证等）
- Intro Step4 同意弹窗须勾选两份协议；`harmonix_privacy_accepted=1` 后才 `wx.login` / 提交昵称等资料
- 「我的」可再次打开协议；可选托管：`https://yqchen.blog/ha/legal/privacy.html`（需部署 `frontend/public/legal/`）

## 微信开发者工具本地验证

1. 打开「微信开发者工具」→ 导入项目，目录选仓库内 `miniprogram/`（不要选仓库根目录）
2. AppID：公共配置为 `touristappid`（可直接编译预览）。真机/上传在 `project.private.config.json` 覆盖为真实 AppID（当前团队调试可用 `wx6c4ac2c15f287956`）。**禁止**使用无效占位符 `__LOCAL_WECHAT_APPID__`，否则项目无法启动
2b. WechatSI：根包与 ha2 均在 `app.json` 声明 `plugins.WechatSI`（`0.3.5` / `wx069ba97219f66d99`）。请用 private 真实 AppID 打开；未授权时 DevTools 会启动失败（可临时去掉 plugins 调试，此时只有「正在聆听…」无边说边出字）
3. 详情 → 本地设置：勾选「不校验合法域名、web-view（业务域名）、TLS 版本以及 HTTPS 证书」
4. 编译后应落在 AI Tab：可见四 chip「完善档案 / 陪伴 / 提升计划 / 理想女友|理想男友|理想对象」（随性别）
5. 冒烟：
   - 文字发送出现流式回复
   - 档案未完成时默认「完善档案」；完成后默认「陪伴」
   - 提升计划：计划导读（why/how/benefits）→「确认计划」→ 今日任务 / 全部任务并可打卡
   - 理想对象模式：保存档案（描述+性格）→ 再对话；上传失败需显式 toast；男用户 chip 为理想女友、女用户为理想男友
   - 根包：无右上角通话；输入旁麦图标 + 下方「陪聊|倾听」；顶栏图标在「正在听 / AI 正在说」间切换；倾听「我说完了」后总结反馈写回主对话
   - ha2：无右上角通话；输入旁麦图标 + 下方「陪聊|倾听」；录音中实时字幕；倾听「我说完了」后总结反馈
   - 底部 4 个 Tab：`专属AI | 合拍 | 心动 | 我的`（临时双中栏；双方确认后跳转心动）
   - 顶部模式 chip 字号大于底部 Tab 标签；理想对象建档表单字段间距正常、照片有缩略图，编辑中不与输入栏叠压
6. 上传：需真实 AppID + 上传权限；本仓库不代传

## 实时字幕与了解提示

- **根包**（`miniprogram/`）与 **ha2**（`projects/miniprogram`）均声明 `plugins.WechatSI`（`wx069ba97219f66d99` @ `0.3.5`）。须用已在公众平台授权该插件的真实 AppID（`project.private.config.json`，当前调试 `wx45ce1339ec73aa2b`）打开。
- **勿只靠 `onRecognize`**：0.3.5+ 社区反馈 interim 常失效。实现为 ~3s 短 chunk：`onStop` 累加识别字（空则对该 chunk 文件做 `/ai/speech-to-text`）并自动 restart，写入**对话区用户气泡**（根包：Onboarding 主列表 / Discover 语音 overlay 的 `voiceMessages`；ha2：AI Tab / onboarding `messages`）。
- 点麦后立刻出现「正在聆听…」流式用户气泡（虚线描边 / 略透明）；有字后同气泡更新；松手或「我说完了」后定稿再走 AI 回复。根包主对话写入 `chatMessages`（不再依赖右上角通话 overlay）。
- 插件不可用时诚实回退：录音中仅「正在聆听…」，结束后文件 ASR；**不会**伪造识别文字。控制台看 `[liveSpeech] probe` / `[voice] WechatSI chunked live` / `[voice] fallback`。
- 完善档案：副标题下常驻六维进度芯片（covered ✓ / pending，文案对齐 `TOPIC_LABELS_ZH`）；`covered_topics` 新增时另有短暂 tip「对你的「某方面」了解增加了」。陪伴 / 倾听：不常驻 checklist，仅 tip。

## 图标按钮

见仓库内 `miniprogram/pages/discover/` 样式与图标类名约定。
