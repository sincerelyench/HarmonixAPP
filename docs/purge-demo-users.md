# 清掉演示 / 测试用户（HX-19）

用户要求：合拍里的测试账号、假候选、演示号 **101~105（及 seed 的 101~115）** 全部删除，不再保留。

本文件给协调者做线上清库与核对；代码侧已改为 **只 purge、不 re-seed**。

## 代码侧已做的事

| 区域 | 变更 |
|------|------|
| `backend/scripts/seed_demo.py` | 只删除 101–115（及对应 openid），不再插入人设 |
| `backend/scripts/demo_three_users_flow.py` | 退役，直接退出 |
| `/ha` 前端 header | 去掉 101–105 quick switch |
| spa `DemoUserBar` | 去掉 |
| iOS Debug「演示快速切换」 | 去掉 |
| auth demo allowlist `101–115` | 去掉（生产不再用 code=101 旁路 WeChat） |
| ha2 `111@111` / `ha2-demo-111` / 林清 mutual seed / MOCK 合拍候选 / MOCK 收到的心动 | 去掉或置空 |
| `make backend-seed` | 等同 `make backend-purge-demo` |

## 本地 / 机内清库

```bash
# 仓库根，指向目标库
export DATABASE_URL='postgresql://harmonix:…@127.0.0.1:5432/harmonix'
make backend-purge-demo
# 或：
. .venv/bin/activate && python backend/scripts/seed_demo.py
```

## 东京 Harmonix（FastAPI）清库步骤（协调者 SSH）

主机：`root@8.216.53.29`，backend 目录常见为 `/opt/harmonix-ha`，库在本机 Postgres。

1. 部署含本变更的 `main` 到 `/opt/harmonix-ha`（含更新后的 `backend/scripts/seed_demo.py`）。
2. 用线上 `DATABASE_URL` 跑 purge（二选一）：

```bash
# 若进程环境已有 DATABASE_URL（systemd / .env）：
cd /opt/harmonix-ha
source .venv/bin/activate   # 或项目实际 venv
python backend/scripts/seed_demo.py
```

```bash
# 或显式传入（按机上真实连接串改）：
DATABASE_URL='postgresql://harmonix:PASSWORD@127.0.0.1:5432/harmonix' \
  python /opt/harmonix-ha/backend/scripts/seed_demo.py
```

3. 核对：

```sql
SELECT id, openid, nickname FROM users
 WHERE id BETWEEN 101 AND 115
    OR openid ~ '^(demo_)?(10[1-9]|11[0-5])$';
-- 期望 0 行

SELECT COUNT(*) FROM matches
 WHERE user_low BETWEEN 101 AND 115 OR user_high BETWEEN 101 AND 115;
-- 期望 0
```

4. 可选：关掉仍开启的演示登录开关（已无 allowlist，但建议生产保持关闭）：

```bash
# systemd / env：ALLOW_DEMO_LOGIN 不要设为 true（或显式 false）
```

5. 重启 FastAPI（若只跑了 SQL/脚本且未改进程）：`systemctl restart …`（按机上实际 unit，常见与 `:18000` 对应）。

## 东京 ha2 清库步骤

ha2 DB 常见为同一 Postgres 上的 ha2 表（`ha2_users` / `ha2_crushes`…），服务 `/opt/harmonix-ha2:15000`。

```sql
-- 演示账号与种子 mutual
DELETE FROM ha2_crush_messages
 WHERE crush_id IN (
   SELECT id FROM ha2_crushes
    WHERE user_id = 'ha2-demo-111'
       OR candidate_id = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890'
       OR id = 'ha2-demo-crush-111-linqing'
 );

DELETE FROM ha2_crushes
 WHERE user_id = 'ha2-demo-111'
    OR candidate_id = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890'
    OR id = 'ha2-demo-crush-111-linqing';

DELETE FROM ha2_users
 WHERE id = 'ha2-demo-111'
    OR email = '111@111';

-- 若表里曾灌过 fixture 候选人，按实际表名清理（无则跳过）：
-- DELETE FROM match_candidates WHERE id IN (...);
```

部署 ha2 代码后，`111@111` 不再自动登录/灌林清；合拍候选不再返回 MOCK 三人。

## spa

`/spa` 顶部演示条已去掉；不再用 101–105 调 `wx_login`。清库后旧 JWT 可能 401，用户重新走真实登录即可。

## 验证

- `make verify`：smoke 断言 **不再** 出现 header `[101, 102, 103, 104, 105]` / seed 人设。
- 线上：`/ha` 无 101–105 按钮；合拍列表为空或仅真实用户；ha2 登录页无默认 `111@111`。
