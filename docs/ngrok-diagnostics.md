# Ngrok 间歇性 Hostname 故障排查（Agent 工具包）

适用问题：
- `A server with the specified hostname could not be found`
- 同一 hostname 间歇性可用/不可用，难以复盘

本工具包提供三类证据：
- 外部探针日志（用户面是否失败）
- 本地 ngrok agent 状态日志（tunnel 是否存在）
- ngrok debug 信号（rebind / reconnect / disconnect）

一键并发采集请优先参考：`docs/ngrok-agent-runbook.md`

## 1) 先启动 ngrok（带 debug 日志）

```bash
ngrok http 8000 --domain=YOUR_DOMAIN.ngrok.app --log=stdout --log-level=debug --log-format=json 2>&1 | tee -a /tmp/ngrok-debug.log
```

## 2) 采集探针日志（终端 A）

注意：务必使用真实 ngrok 域名，不要使用 `YOUR_DOMAIN` 占位字符串。

```bash
PYTHONPATH=backend .venv/bin/python backend/scripts/ngrok_diag.py \
  probe \
  --url https://quotation-proactive-tannery.ngrok-free.dev/healthz \
  --output /tmp/ngrok-probe.jsonl \
  --interval 5

# 若本机证书链异常，临时关闭 TLS 校验继续采证
PYTHONPATH=backend .venv/bin/python backend/scripts/ngrok_diag.py \
  probe \
  --url https://YOUR_DOMAIN.ngrok.app/health \
  --output /tmp/ngrok-probe.jsonl \
  --interval 5 \
  --insecure
```

## 3) 采集 agent 状态日志（终端 B）

```bash
PYTHONPATH=backend .venv/bin/python backend/scripts/ngrok_diag.py \
  agent-state \
  --output /tmp/ngrok-agent-state.jsonl \
  --interval 5
```

## 4) 生成时间线关联报告

```bash
PYTHONPATH=backend .venv/bin/python backend/scripts/ngrok_diag.py \
  timeline \
  --probe-log /tmp/ngrok-probe.jsonl \
  --state-log /tmp/ngrok-agent-state.jsonl \
  --ngrok-log /tmp/ngrok-debug.log \
  --window-seconds 10 \
  --output-json /tmp/ngrok-incidents.jsonl
```

输出示例：
- `agent_offline_or_unbound`: 故障窗口内本地 tunnel 数为 0
- `possible_hostname_competition_or_rebind`: tunnel 存在，但 debug 出现 rebind 迹象
- `agent_transport_instability`: 发现 disconnect/reconnect/connect_error 信号
- `edge_mapping_intermittent`: tunnel 存在但未见强信号，偏边缘映射瞬时异常

## 5) Agent 分析建议（标准流程）

- 先锁定失败时间窗（probe）
- 对齐同一时间窗的 agent-state 和 ngrok-debug
- 给出“证据 -> 结论”链路，不做猜测
- 至少输出：
  - 首次失败时间
  - 失败总次数
  - 每类 classification 计数
  - 最可能根因与下一步验证动作

## 6) 常见结论与动作

- `agent_offline_or_unbound` 高占比：
  - 优先检查本机休眠、网络切换、ngrok 进程退出
  - 使用守护进程（launchd/systemd）自动拉起
- `possible_hostname_competition_or_rebind` 高占比：
  - 排查是否有其它机器/CI 进程占用同 hostname
  - 统一单一启动入口，禁止多人共享固定域名
- `agent_transport_instability` 高占比：
  - 排查 VPN、公司代理、网络抖动
  - 固定网络后复测并比较分布

## 7) 最小化复现采集（10 分钟）

```bash
PYTHONPATH=backend .venv/bin/python backend/scripts/ngrok_diag.py probe --url https://YOUR_DOMAIN.ngrok.app/health --output /tmp/ngrok-probe.jsonl --interval 2 --count 300
PYTHONPATH=backend .venv/bin/python backend/scripts/ngrok_diag.py agent-state --output /tmp/ngrok-agent-state.jsonl --interval 2 --count 300
```

结束后跑 timeline 命令即可得到可复盘证据。
或直接用一键脚本自动发现 ngrok public_url（推荐）：

```bash
bash backend/scripts/ngrok_diag_collect.sh --duration 900 --interval 5 --out-dir /tmp/ngrok-diag --ngrok-log /tmp/ngrok-debug.log
```
