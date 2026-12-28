# WeChat Mini Program — AI Tab

> 产品口语「小程序」默认指 **`projects/miniprogram/`**（ha2）。本文档描述的是仓库根 **`miniprogram/`**（Harmonix FastAPI 客户端），仅在任务点名根包时使用。

根小程序 AI Tab 与 ha2 网页对齐，入口为 `miniprogram/pages/discover/`（`app.json` tabBar 第一项「专属AI」）。顶栏是 完善档案 | 陪伴，提升计划只在门槛之后出现。虚拟女友或男友在陪伴里面，不单独占顶栏。

## 能力

| 模式 | 文案 | API | 语音 |
|------|------|-----|------|
| archive | 完善档案 | `POST /user/onboard-chat` SSE | 输入栏麦克风进入陪聊；停顿约 0.4 秒后接话并提问，说话可打断 |
| companion | 陪伴 | `POST /companion/chat` SSE | 同上。陪伴里再选 AI 陪伴或虚拟女友/男友陪伴 |
| plan | 提升计划 | `GET/POST /improvement/*` + `PATCH /improvement/tasks/{id}` | 无实时语音（文字教练 + 任务打卡） |
| ideal_girlfriend | 虚拟女友/男友（在陪伴内） | `GET/PUT /ideal-girlfriend/profile`、`POST/DELETE /photo`、SSE `/chat` | 同一套陪聊。文案随 `users.gender`（男→女友 / 女→男友 / 其他→对象） |

默认模式：`onboarding_stage` 未完成 → 完善档案；已完成 → 陪伴。画像确认后进入陪伴，并带上最近一次日常陪伴；还没有用户发言时显示开场，邀请讲故事、感情和过往经历，不会因为建档对话还在就把人送回完善档案。

**提升计划 chip 默认不显示。** 出现条件与 ha2 相同，判定在 `miniprogram/utils/planOffer.ts`（与 `backend/app/services/plan_offer.py` 对齐）：建档 / 陪伴 / 理想对象里用户说到自己的缺点或想提升的点，或已表达列表里的婉拒理由含可练习的相处方式。记在本机 `hx_plan_offer_v1`。打开计划时 `POST /improvement/draft` 带 `user_focus`，内容跟这句原话，不写死一套文案。距离、年龄、单纯「不合适」不出现。

档案 UI：onboarding 与 AI「完善档案」只显示进度条和 `n/24`。切面名称和三支柱介绍不放在进度和正文之间。一条实质用户回复最多记 1 个细节。未到门槛时是灰色提示「再聊几轮后可生成画像（细节 n/24）」；够了才是「我说完了 · 生成画像」。`covered_topics` 仍只驱动短暂覆盖提示和 nudge。

提升计划：进入时先展示计划导读（为何选 / 怎么执行 / 完成后好处，来自 `rationale` / `how_to_execute` / `expected_outcomes`，可收起）；确认后展示练习任务列表与进度；用户可点选完成（确定性 PATCH，不伪造进度）。

虚拟理想对象（mode key `ideal_girlfriend`）放在陪伴里，不占顶栏：先填写描述 + 性格（标签/文本），可选 `chooseMedia` 上传形象参考照片（COS/MinIO HTTPS URL），保存后以照片为虚拟人头像进入 SSE 对话。v1「根据照片」= 头像展示 + prompt 外貌参考（非真人、非换脸）。文案随当前用户性别切换。编辑卡最高约 32vh，表单在卡内滚动，对话和输入留在卡片下面。

语音路径（微信无 Doubao realtime WS）：输入栏麦克风或右上角通话都进入同一场陪聊。识别用 WechatSI 短 chunk 或文件 ASR，回复走当前模式的对话接口（建档 `onboard-chat`、陪伴 `companion/chat`、虚拟对象 `ideal-girlfriend/chat`），不走倾听记录，也不等「我说完了」。停顿约 0.4 秒就接话；回应时再点麦克风会取消这一轮并继续听。档案维度新增时短暂 tip「对你的「某方面」了解增加了」。ASR 解析优先完整 `result.text`，避免与 `utterances` 拼接造成重复；客户端再做一次 normalize。

## API Base

`miniprogram/config.ts`:

- **develop（DevTools）默认**：`http://127.0.0.1:8000/ha/api/v1`（本机 FastAPI，或 `ssh -N -L 8000:127.0.0.1:18000` 隧道到东京 CVM）
- **trial / release**：`http://8.216.53.29/ha/api/v1`（东京 nginx :80 → FastAPI :18000）
- 覆盖：`wx.setStorageSync('harmonix_api_base', '...')`，并勾选「不校验合法域名」
- 顶栏状态：`助手可用` / `兼容模式` / `助手不可用`（LLM 探针失败）/ **`后端未接通`**（请求无响应，常见于公网 HTTPS 被 ICP 拦截或本机未起后端）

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
4. 编译后应落在 AI Tab：顶栏是「完善档案 / 陪伴」，提升计划默认不出现。点开陪伴后才有「AI 陪伴 / 虚拟女友|虚拟男友|虚拟对象」
5. 冒烟：
   - 文字发送出现流式回复
   - 档案未完成时默认「完善档案」；完成后默认「陪伴」
   - 提升计划：计划导读（why/how/benefits）→「确认计划」→ 今日任务 / 全部任务并可打卡
   - 陪伴里的虚拟对象：保存档案（描述+性格）→ 再对话；上传失败需显式 toast；男用户看到虚拟女友、女用户看到虚拟男友
   - 根包和 ha2：输入旁麦克风进入陪聊（停顿后接话，可以打断）；没有陪聊/倾听切换，也没有「我说完了」才接话
   - 底部 4 个 Tab：`专属AI | 合拍 | 心动 | 我的`（临时双中栏；双方确认后跳转心动）
   - 顶部模式 chip 字号大于底部 Tab 标签；理想对象建档表单字段间距正常、照片有缩略图，编辑中不与输入栏叠压
6. 上传：需真实 AppID + 上传权限；本仓库不代传

## 实时字幕与了解提示

- **根包**（`miniprogram/`）与 **ha2**（`projects/miniprogram`）均声明 `plugins.WechatSI`（`wx069ba97219f66d99` @ `0.3.5`）。须用已在公众平台授权该插件的真实 AppID（`project.private.config.json`，当前调试 `wx45ce1339ec73aa2b`）打开。
- **勿只靠 `onRecognize`**：0.3.5+ 社区反馈 interim 常失效。实现为 ~3s 短 chunk：`onStop` 累加识别字（空则对该 chunk 文件做 `/ai/speech-to-text`）并自动 restart，写入**对话区用户气泡**（根包：Onboarding 主列表 / Discover 语音 overlay 的 `voiceMessages`；ha2：AI Tab / onboarding `messages`）。
- 点麦后立刻出现「正在聆听…」流式用户气泡（虚线描边 / 略透明）；有字后同气泡更新；这一轮说完后定稿再走 AI 回复。
- 插件不可用时诚实回退：录音中仅「正在聆听…」，结束后文件 ASR；**不会**伪造识别文字。控制台看 `[liveSpeech] probe` / `[voice] WechatSI chunked live` / `[voice] fallback`。
- 完善档案：进度条和 `n/24`。不要在进度和正文之间列出六切面名称或三支柱介绍。`covered_topics` 新增时仍有短暂 tip「对你的「某方面」了解增加了」。陪伴：不常驻 checklist，仅 tip。

## 图标按钮

见仓库内 `miniprogram/pages/discover/` 样式与图标类名约定。
