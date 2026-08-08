# Debug Session: frontend-unreachable
- **Status**: [OPEN]
- **Issue**: 用户反馈“连不上”，当前需要确认是前端页面不可达、前端无法访问后端，还是本机/代理访问路径异常。
- **Debug Server**: pending
- **Log File**: .dbg/trae-debug-log-frontend-unreachable.ndjson

## Reproduction Steps
1. 访问本地前端开发地址，观察是否能打开页面。
2. 如果页面可打开，继续检查前端调用后端接口是否失败。
3. 对比本机端口监听、HTTP 响应、代理配置和浏览器侧错误信息。
4. 用户补充现象：返回当前页面时又跳到 `/riji/`。

## Hypotheses & Verification
| ID | Hypothesis | Likelihood | Effort | Evidence |
|----|------------|------------|--------|----------|
| A | 前端开发服务器未真正启动或未监听正确地址 | High | Low | Pending |
| B | 前端已启动，但浏览器访问走了错误地址或本机代理干扰 | High | Low | Pending |
| C | 页面能打开，但调用后端接口失败，表现为“连不上” | Medium | Low | Pending |
| D | Vite 只监听 IPv6/localhost，当前访问方式不匹配 | Medium | Low | Pending |
| E | 新切换的环境变量或 API 基址导致页面启动后白屏/请求报错 | Medium | Medium | Pending |

## Log Evidence
- `curl -I http://localhost:5173` 返回 `302 Found`，`Location: /riji/`
- `curl -I http://127.0.0.1:5173` 返回 `200 OK`
- `curl http://127.0.0.1:5173` 页面标题为 `Harmonix`
- `lsof -nP -iTCP:5173 -sTCP:LISTEN` 显示两个监听：
  - `PID 94504`：当前项目 `node ./node_modules/.bin/vite --host`
  - `PID 4109`：`/Users/yanqing/Downloads/voice-diary/web/node_modules/.bin/vite`

## Verification Conclusion
- 已确认当前项目前端服务是可访问的，但 `localhost:5173` 与另一个项目的 Vite 服务冲突。
- 当前最可能现象是：访问 `localhost:5173` 时命中错误服务；访问 `127.0.0.1:5173` 时命中当前项目服务。
- 用户补充的“回自己跳转到 riji”与上述端口冲突现象一致，不是当前项目代码内的路由逻辑导致。
