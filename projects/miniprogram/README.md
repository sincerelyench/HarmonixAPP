# ha2 微信小程序

把 `projects/`（ha2 Next.js）主流程迁到微信小程序，**独立于** 仓库根目录的 Harmonix `miniprogram/`。

## 打开方式

1. 安装 [微信开发者工具](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html)
2. 导入项目：选择仓库内 **`projects/`** 目录（不是 `projects/miniprogram/`，也不是仓库根）
3. `project.config.json` 已设置 `"miniprogramRoot": "miniprogram/"`；公共 appid 为 `touristappid`，真实 AppID 在 `project.private.config.json`
4. **不要**在未授权时往 `app.json` 加 `plugins.WechatSI`（会启动失败）。实时字幕可选：公众平台授权后合并 `app.plugins.wechatSI.example.json`
5. 本地调试勾选 **不校验合法域名**；编译后从登录页开始：演示账号 `111@111` / `111111`

## API Base

配置见 `miniprogram/config.ts`：

| 环境 | 默认 Base |
|------|-----------|
| develop / trial / release | `https://yqchen.blog/ha2/api` |
| 本地 Next（`projects/`，端口 5000，无 basePath） | `http://127.0.0.1:5000/api` |

覆盖方式（开发者工具 Console / 设置页）：

```js
wx.setStorageSync('ha2_api_base', 'http://127.0.0.1:5000/api')
```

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
    custom-tab-bar/            # AI | 合拍↔心动 | 我的（互斥三 Tab）
    utils/                     # aiTab, voice(RecorderManager+ASR)
    store/
```

## 已实现流程

- 登录 / 注册 / 会话恢复 / 退出
- Onboarding：欢迎（说明六维收集）→ 基础信息 → 对话（进度条+维度勾选，文字+语音）→ 总结确认
- AI Tab：完善档案 / 陪伴 / 吸引力提升；SSE 调 `/llm/chat`；右上角通话进入陪聊/倾听 overlay（模式切换对齐 iOS）；「我说完了」不关会话；WechatSI 实时字幕（不可用则「正在聆听…」）；输入栏仅文字+发送
- Tab：`AI | 合拍↔心动 | 我的`（mutual crush 后中间入口改「心动」）
- 合拍列表 / 详情 / 表达心动
- 心动列表 / 简单对话
- 我的 / 设置（API base）

## 与 Web（ha2）的已知差距

- **无 Doubao realtime duplex**：默认 `RecorderManager` → `/asr` → `/llm/chat`（录音中「正在聆听…」）；若已授权并合并 WechatSI 插件块则可 interim 流式上屏
- **无浏览器 TTS**；未接 `/tts` 播放。后续若接 `POST /api/tts`，默认 speaker 须与 iOS 一致：`zh_female_vv_jupiter_bigtts`
- Onboarding UI 有进度维度；完整认知卡片动画 / Aura 仍简化
- ASR：服务端须优先 `result.text`（勿与 utterances 拼接）；客户端另有 normalize。生产需部署含该修复的 ha2
- 合拍分数仍为前端近似展示（与 web mock 一致）
- 需部署含 `token` 响应 + Bearer 鉴权的 ha2 后端；旧部署登录会提示缺令牌
- 未上传微信平台、未配置正式合法域名（需在公众平台加 `yqchen.blog`）

## 与根目录 `miniprogram/` 的关系

| | 根 `miniprogram/` | `projects/miniprogram/` |
|--|--|--|
| 后端 | Harmonix FastAPI `/ha/api/v1` | ha2 Next `/ha2/api` |
| 产品 | 主合拍实验室 | ha2 Onboarding Demo 移植 |
| 状态 | 遗留主包（除非明确要求） | 本任务新建包 |
