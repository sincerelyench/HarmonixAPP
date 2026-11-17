# ha2 微信小程序

把 `projects/`（ha2 Next.js）主流程迁到微信小程序，**独立于** 仓库根目录的 Harmonix `miniprogram/`。

## 打开方式

1. 安装 [微信开发者工具](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html)
2. 导入项目：选择仓库内 **`projects/`** 目录（不是 `projects/miniprogram/`，也不是仓库根）
3. `project.config.json` 已设置 `"miniprogramRoot": "miniprogram/"`；公共 appid 为 `touristappid`，真实 AppID 在 `project.private.config.json`
4. `app.json` 已声明 **微信同声传译** `WechatSI`（`wx069ba97219f66d99` @ `0.3.5`）用于陪聊/倾听流式字幕。请用 `project.private.config.json` 里已授权该插件的真实 AppID 打开；裸 `touristappid` 会因插件未授权而启动失败
5. 本地调试勾选 **不校验合法域名**；编译后从登录页开始：演示账号 `111@111` / `111111`
6. **隐私合规：** 登录/注册须勾选《用户服务协议》《隐私政策》后才能提交邮箱账号；协议页 `pages/legal/legal?doc=terms|privacy`

## API Base

配置见 `miniprogram/config.ts`：

| 环境 | 默认 Base |
|------|-----------|
| develop / trial / release | `http://8.216.53.29/ha/api/v1`（Harmonix FastAPI） |
| 本机（设置页「使用本机」） | `http://127.0.0.1:5001/api`（`cd projects && pnpm dev`；AirPlay 占 5000 时脚本回退 5001） |

覆盖方式（开发者工具 Console / 设置页）：

```js
wx.setStorageSync('ha2_api_base', 'http://8.216.53.29/ha/api/v1')
```

若 storage 里仍是旧的 `http://8.216.53.29/ha2/api` 或 `:9000/ha2/api`，会自动改写成 FastAPI 默认。本机覆盖仍走设置页「使用本机」。本机 `/api/llm/chat` 若 webpack 下 500（`__webpack_require__.add`），用 `HA2_USE_TURBOPACK=1 pnpm dev`。请求路径仍是 ha2 名称，FastAPI 上没有 `/llm/chat`。

请求路径示例：`{API_BASE}/auth/login`、`/llm/chat`、`/match/candidates`、`/crush`、`/asr`。

鉴权：登录/注册响应体返回 `token`；后续请求带 `Authorization: Bearer <token>` 与 `X-Ha2-Session`（ha2 服务端已支持，兼容原 httpOnly cookie 网页端）。

## 目录结构

```
projects/
  project.config.json          # miniprogramRoot → miniprogram/
  miniprogram/
    app.ts / app.json / app.wxss
    config.ts
    api/                       # auth, ai, match, client(SSE)
    pages/
      login, register, onboarding
      ai (三模式), match, match-detail
      crush, crush-chat
      profile, settings
    custom-tab-bar/            # 专属AI | 合拍↔心动 | 我的（互斥三 Tab）
    utils/                     # aiTab, voice(WechatSI interim + RecorderManager ASR)
    store/
```

## 已实现流程

- 登录 / 注册 / 会话恢复 / 退出
- Onboarding：欢迎（说明六维收集）→ 基础信息 → 对话（进度条+维度勾选，文字+语音）→ 总结确认
- AI Tab：完善档案 / 陪伴 / 吸引力提升；SSE 调 `/llm/chat`；输入栏文字+语音+发送；下方全局「陪聊|倾听」二选一（均可文字/语音）；倾听用「我说完了」总结；WechatSI 实时字幕
- Tab：`专属AI | 合拍↔心动 | 我的`（mutual crush 后中间入口改「心动」）
- 合拍列表 / 详情 / 表达心动
- 心动列表 / 简单对话
- 我的 / 设置（API base）

## 与 Web（ha2）的已知差距

- **无 Doubao realtime duplex**：陪聊/倾听优先 WechatSI interim 流式上屏 → `/llm/chat`；插件失败才回退 `RecorderManager` → `/asr` +「正在聆听…」
- **无浏览器 TTS 默认回退**；未接 `/tts` 播放。后续若接 `POST /api/tts`，须传 `voice` = `speakerForUserGender`（男→维维 / 女→云舟），服务端 `toHttpTtsSpeaker` 映射到 HTTP uranus，与 ha2 web 一致
- Onboarding UI 有进度维度；完整认知卡片动画 / Aura 仍简化
- ASR：服务端须优先 `result.text`（勿与 utterances 拼接）；客户端另有 normalize。生产需部署含该修复的 ha2
- 合拍分数仍为前端近似展示（与 web mock 一致）
- 需部署含 `token` 响应 + Bearer 鉴权的 ha2 后端；旧部署登录会提示缺令牌
- 未上传微信平台、未配置正式合法域名（需在公众平台加 `yqchen.blog`）

## 与根目录 `miniprogram/` 的关系

| | 根 `miniprogram/` | `projects/miniprogram/` |
|--|--|--|
| 后端 | Harmonix FastAPI `/ha/api/v1` | 默认同一 FastAPI `http://8.216.53.29/ha/api/v1`；路径仍是 ha2 的 `/llm/chat` 等。本机可改回 `http://127.0.0.1:5001/api` |
| 产品 | 主合拍实验室 | ha2 Onboarding Demo 移植 |
| 状态 | 遗留主包（除非明确要求） | 本任务新建包 |
