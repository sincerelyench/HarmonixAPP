# Agent Runbook: 一键并发采集 ngrok 间歇性故障

目标：让 agent 用一条命令完成“并发采集 + 时间线分析”，把偶发 hostname 错误变成可复盘证据。

## 前置条件

- 仓库根目录存在 `.venv`（若没有先执行 `make backend-install`）
- ngrok 已在另一个终端启动（建议开启 debug JSON 日志）

推荐启动 ngrok：

```bash
ngrok http 8000 --domain=YOUR_DOMAIN.ngrok.app --log=stdout --log-level=debug --log-format=json 2>&1 | tee -a /tmp/ngrok-debug.log
```

## 一键并发采集（推荐）

```bash
bash backend/scripts/ngrok_diag_collect.sh \
  --duration 900 \
  --interval 5 \
  --window 10 \
  --out-dir /tmp/ngrok-diag \
  --ngrok-log /tmp/ngrok-debug.log
```

该脚本会自动并发运行：
- 外部 probe 采集
- 本地 agent-state 采集
- 结束后自动跑 timeline 关联并生成 incident 报告

默认会从 `http://127.0.0.1:4040/api/tunnels` 自动发现 ngrok `public_url`，并探测 `<public_url>/healthz`。

输出文件：
- `/tmp/ngrok-diag/ngrok-probe.jsonl`
- `/tmp/ngrok-diag/ngrok-agent-state.jsonl`
- `/tmp/ngrok-diag/ngrok-incidents.jsonl`
- `/tmp/ngrok-diag/timeline.txt`

## Makefile 调用（给 agent 更短命令）

```bash
make ngrok-collect DURATION=900 INTERVAL=5 WINDOW=10 OUT_DIR=/tmp/ngrok-diag NGROK_LOG=/tmp/ngrok-debug.log

# 手动指定 URL（覆盖自动发现）
make ngrok-collect URL=https://quotation-proactive-tannery.ngrok-free.dev/healthz DURATION=900 OUT_DIR=/tmp/ngrok-diag

# 如果本机证书链异常（例如企业代理导致 SSL 校验失败）
make ngrok-collect URL=https://YOUR_DOMAIN.ngrok.app/health DURATION=900 OUT_DIR=/tmp/ngrok-diag INSECURE=1
```

## Agent 输出模板（建议固定）

agent 在完成采集后，建议输出以下四段：

1. 采集参数
- URL / duration / interval / window / ngrok-log

2. 关键统计
- 失败总次数
- 首次失败时间（UTC）
- classification 分布计数

3. 根因判断（证据链）
- 例如：`possible_hostname_competition_or_rebind` 占比高 + ngrok log 出现 rebind 信号

4. 下一步动作
- 例如：排查是否有第二个 agent/机器占用同 hostname

## 常用短时采样（10 分钟）

```bash
bash backend/scripts/ngrok_diag_collect.sh \
  --url https://YOUR_DOMAIN.ngrok.app/health \
  --duration 600 \
  --interval 2 \
  --out-dir /tmp/ngrok-diag-short
```

## 注意

- 该脚本只做读取与日志落盘，不会修改 ngrok 或后端配置。
- `--ngrok-log` 可选；未提供时仍可基于 probe+state 做基础归因。
- 若 probe 报 `CERTIFICATE_VERIFY_FAILED`，可临时加 `--insecure`（或 `INSECURE=1`）继续采证；问题定位后应恢复证书校验。
