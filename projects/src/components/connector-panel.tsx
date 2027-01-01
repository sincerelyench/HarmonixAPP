"use client";

import { useCallback, useEffect, useState } from "react";
import {
  addManualMemory,
  decideConnectorScope,
  deleteMemory,
  fetchConnectorOverview,
  fetchMemories,
  updateConnectorRegion,
  type ConnectorOverview,
  type MemoryListResponse,
} from "@/lib/connector-client";
import {
  connectorLabel,
  connectorStatusLabel,
  memoryKindLabel,
  memorySourceLabel,
  scopeLabel,
  type ConnectorRegion,
  type ConnectorScopeState,
  type ConnectorView,
  type MemoryKind,
  type MemorySource,
} from "@/lib/connectors";

const STATUS_STYLE: Record<ConnectorScopeState["status"], string> = {
  granted: "text-emerald-300",
  pending: "text-[#B5A8F7]",
  denied: "text-red-300",
  revoked: "text-[var(--muted-foreground)]",
  not_requested: "text-[var(--muted-foreground)]",
};

const SOURCE_STYLE: Record<MemorySource, string> = {
  connector: "text-[var(--accent)]",
  conversation: "text-[#B5A8F7]",
  manual: "text-sky-300",
};

const MEMORY_KIND_CHOICES: MemoryKind[] = ["preference", "focus", "context"];

function ScopeRow({
  connector,
  scope,
  busy,
  onDecide,
}: {
  connector: ConnectorView;
  scope: ConnectorScopeState;
  busy: boolean;
  onDecide: (
    connectorId: ConnectorView["id"],
    scopeId: string,
    decision: "grant" | "deny" | "revoke",
  ) => void;
}) {
  return (
    <li className="rounded-xl bg-white/[0.03] px-3 py-2 text-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium">
            {scope.label}
            <span className="ml-2 text-[11px] text-[var(--muted-foreground)]">
              {scope.dataKind}
            </span>
          </p>
          <p className="mt-0.5 text-xs text-[var(--muted-foreground)]">
            {scope.description}
          </p>
          {scope.status === "pending" && scope.reason ? (
            <p className="mt-1 text-[11px] text-[#B5A8F7]/90">请求原因：{scope.reason}</p>
          ) : null}
        </div>
        <span className={`shrink-0 text-[11px] ${STATUS_STYLE[scope.status]}`}>
          {connectorStatusLabel(scope.status)}
        </span>
      </div>
      <div className="mt-1.5 flex flex-wrap gap-3 text-[11px]">
        {scope.status === "granted" ? (
          <button
            type="button"
            disabled={busy}
            className="text-red-300 disabled:opacity-40"
            onClick={() => onDecide(connector.id, scope.id, "revoke")}
          >
            撤回授权
          </button>
        ) : scope.status === "pending" ? (
          <>
            <button
              type="button"
              disabled={busy}
              className="text-[var(--accent)] disabled:opacity-40"
              onClick={() => onDecide(connector.id, scope.id, "grant")}
            >
              允许
            </button>
            <button
              type="button"
              disabled={busy}
              className="text-red-300 disabled:opacity-40"
              onClick={() => onDecide(connector.id, scope.id, "deny")}
            >
              拒绝
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              disabled={busy}
              className="text-[var(--accent)] disabled:opacity-40"
              onClick={() => onDecide(connector.id, scope.id, "grant")}
            >
              {scope.status === "not_requested" ? "授权" : "重新授权"}
            </button>
            {scope.status === "not_requested" ? (
              <button
                type="button"
                disabled={busy}
                className="text-[var(--muted-foreground)] disabled:opacity-40"
                onClick={() => onDecide(connector.id, scope.id, "deny")}
              >
                拒绝
              </button>
            ) : null}
          </>
        )}
      </div>
    </li>
  );
}

export function ConnectorPanel() {
  const [overview, setOverview] = useState<ConnectorOverview | null>(null);
  const [memories, setMemories] = useState<MemoryListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [manualKind, setManualKind] = useState<MemoryKind>("preference");
  const [manualText, setManualText] = useState("");

  const reload = useCallback(async () => {
    const [ov, mem] = await Promise.all([fetchConnectorOverview(), fetchMemories()]);
    if (!ov) setError("读取连接器状态失败，请稍后再试");
    setOverview(ov);
    setMemories(mem);
    setLoading(false);
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const changeRegion = async (region: ConnectorRegion) => {
    if (!overview || overview.region === region || busyKey) return;
    setBusyKey("region");
    const res = await updateConnectorRegion(region);
    setBusyKey(null);
    if (!res.ok) {
      setError(res.error || "切换版本失败");
      return;
    }
    setError(null);
    setNotice(`已切换到${overview.regions[region]}目录；已授权范围仍保留，可切回后撤回。`);
    await reload();
  };

  const decide = async (
    connectorId: ConnectorView["id"],
    scopeId: string,
    decision: "grant" | "deny" | "revoke",
  ) => {
    if (busyKey) return;
    if (
      decision === "revoke" &&
      !window.confirm("撤回后将不再读取该范围，并清理该范围导入的连接器记忆。确认撤回？")
    ) {
      return;
    }
    setBusyKey(`${connectorId}:${scopeId}`);
    const res = await decideConnectorScope(connectorId, scopeId, decision);
    setBusyKey(null);
    if (!res.ok) {
      setError(res.error || "更新授权失败");
      return;
    }
    setError(null);
    setNotice(res.note || "已更新授权");
    await reload();
  };

  const removeMemory = async (id: string) => {
    const res = await deleteMemory({ id });
    if (!res.ok) {
      setError(res.error || "撤回记忆失败");
      return;
    }
    await reload();
  };

  const clearSource = async (source: MemorySource) => {
    const label = memorySourceLabel(source);
    if (!window.confirm(`确认撤回全部${label}记忆？`)) return;
    const res = await deleteMemory({ source });
    if (!res.ok) {
      setError(res.error || "撤回记忆失败");
      return;
    }
    setNotice(`已撤回 ${res.removed ?? 0} 条${label}记忆。`);
    await reload();
  };

  const submitManual = async () => {
    const text = manualText.trim();
    if (!text) return;
    const res = await addManualMemory(manualKind, text);
    if (!res.ok) {
      setError(res.error || "写入记忆失败");
      return;
    }
    setManualText("");
    setNotice("已写入手动确认记忆（只影响方案，不产生授权）。");
    await reload();
  };

  if (loading) {
    return <p className="text-xs text-[var(--muted-foreground)]">加载连接器与记忆…</p>;
  }

  const region = overview?.region ?? "cn";
  const regionConnectors = (overview?.connectors ?? []).filter((c) => c.region === region);
  const pendingCount = (overview?.pending ?? []).length;

  return (
    <div className="space-y-5">
      <p className="rounded-xl bg-white/[0.03] px-3 py-2 text-xs leading-relaxed text-[var(--muted-foreground)]">
        {overview?.privacyNote}
      </p>

      {notice ? (
        <div className="flex items-start justify-between gap-2 rounded-xl bg-[var(--accent)]/10 px-3 py-2 text-xs">
          <span className="min-w-0 flex-1 leading-relaxed">{notice}</span>
          <button
            type="button"
            className="shrink-0 text-[var(--muted-foreground)]"
            onClick={() => setNotice(null)}
          >
            知道了
          </button>
        </div>
      ) : null}
      {error ? (
        <div className="flex items-start justify-between gap-2 rounded-xl bg-red-500/10 px-3 py-2 text-xs text-red-200">
          <span className="min-w-0 flex-1">{error}</span>
          <button type="button" className="shrink-0" onClick={() => setError(null)}>
            关闭
          </button>
        </div>
      ) : null}

      <section>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-medium">外部连接器</h3>
          <div className="flex gap-1.5">
            {(["cn", "intl"] as ConnectorRegion[]).map((r) => (
              <button
                key={r}
                type="button"
                disabled={busyKey === "region"}
                className={`rounded-lg px-2.5 py-1 text-xs disabled:opacity-40 ${
                  region === r
                    ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                    : "bg-white/5 hover:bg-white/10"
                }`}
                onClick={() => void changeRegion(r)}
              >
                {overview?.regions[r] ?? (r === "cn" ? "国内版" : "国际版")}
              </button>
            ))}
          </div>
        </div>
        <p className="mb-2 text-[11px] text-[var(--muted-foreground)]">
          {region === "cn"
            ? "国内版：飞书、钉钉、腾讯文档、邮箱"
            : "国际版：Google、Notion、GitHub"}
          {pendingCount ? ` · ${pendingCount} 个范围等待你的审批` : ""}
        </p>
        <ul className="space-y-3">
          {regionConnectors.map((c) => (
            <li key={c.id} className="glass-row rounded-xl px-3 py-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-medium">
                    {c.label}
                    <span className="ml-2 text-[11px] font-normal text-[var(--muted-foreground)]">
                      {c.vendor}
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--muted-foreground)]">{c.summary}</p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] ${
                    c.configured
                      ? "bg-emerald-500/15 text-emerald-300"
                      : "bg-white/5 text-[var(--muted-foreground)]"
                  }`}
                >
                  {c.configured ? "OAuth 已配置" : "未配置 OAuth"}
                </span>
              </div>
              {!c.configured ? (
                <p className="mt-1 text-[11px] text-[#B5A8F7]/80">
                  服务端未配置该连接器 OAuth 凭证：授权只记录你的选择，不会读取或同步任何真实数据。
                </p>
              ) : null}
              <ul className="mt-2 space-y-1.5">
                {c.scopes.map((scope) => (
                  <ScopeRow
                    key={scope.id}
                    connector={c}
                    scope={scope}
                    busy={busyKey === `${c.id}:${scope.id}`}
                    onDecide={decide}
                  />
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h3 className="mb-1 text-sm font-medium">记忆 · 两条积累路径</h3>
        <p className="mb-2 text-[11px] leading-relaxed text-[var(--muted-foreground)]">
          {overview?.boundary.body}
        </p>
        <div className="mb-2 flex flex-wrap items-center gap-2 text-[11px] text-[var(--muted-foreground)]">
          <span>连接器 {memories?.counts.connector ?? 0}</span>
          <span>·</span>
          <span>日常对话 {memories?.counts.conversation ?? 0}</span>
          <span>·</span>
          <span>手动 {memories?.counts.manual ?? 0}</span>
          {(memories?.counts.connector ?? 0) > 0 ? (
            <button
              type="button"
              className="ml-auto text-red-300/90"
              onClick={() => void clearSource("connector")}
            >
              撤回全部连接器记忆
            </button>
          ) : null}
          {(memories?.counts.conversation ?? 0) > 0 ? (
            <button
              type="button"
              className="text-red-300/90"
              onClick={() => void clearSource("conversation")}
            >
              撤回全部对话记忆
            </button>
          ) : null}
        </div>

        <div className="mb-3 flex flex-wrap items-center gap-1.5">
          {MEMORY_KIND_CHOICES.map((k) => (
            <button
              key={k}
              type="button"
              className={`rounded-lg px-2 py-1 text-[11px] ${
                manualKind === k
                  ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                  : "bg-white/5 hover:bg-white/10"
              }`}
              onClick={() => setManualKind(k)}
            >
              {memoryKindLabel(k)}
            </button>
          ))}
          <input
            className="min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-black/25 px-2.5 py-1.5 text-xs outline-none focus:border-[var(--ring)]"
            placeholder="手动补充一条偏好/关注点（可选）"
            maxLength={120}
            value={manualText}
            onChange={(e) => setManualText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void submitManual();
            }}
          />
          <button
            type="button"
            disabled={!manualText.trim()}
            className="shrink-0 rounded-lg bg-white/5 px-2.5 py-1.5 text-xs hover:bg-white/10 disabled:opacity-40"
            onClick={() => void submitManual()}
          >
            写入
          </button>
        </div>

        {!memories || memories.items.length === 0 ? (
          <p className="text-xs text-[var(--muted-foreground)]">
            尚无记忆：授权连接器按范围导入，或在对话中说说你的偏好与关注点。
          </p>
        ) : (
          <ul className="space-y-1.5">
            {memories.items.slice(0, 60).map((m) => (
              <li
                key={m.id}
                className="flex items-start justify-between gap-2 rounded-lg bg-white/[0.03] px-2.5 py-1.5 text-xs"
              >
                <span className="min-w-0 flex-1 leading-relaxed">
                  <span className={SOURCE_STYLE[m.source]}>
                    [{memorySourceLabel(m.source)}
                    {m.source === "connector" && m.connectorId
                      ? ` · ${connectorLabel(m.connectorId)}${
                          m.scopeId ? `/${scopeLabel(m.connectorId, m.scopeId)}` : ""
                        }`
                      : ""}
                    ｜{memoryKindLabel(m.kind)}]
                  </span>{" "}
                  {m.content}
                </span>
                <button
                  type="button"
                  className="shrink-0 text-red-300/80"
                  onClick={() => void removeMemory(m.id)}
                >
                  撤回
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
