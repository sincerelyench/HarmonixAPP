"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Check, Home, Pencil, Plus, Search, Settings, X } from "lucide-react";
import { apiPath } from "@/lib/base-path";
import { ensureGuestSession } from "@/lib/guest-client";
import { getFieldMeta } from "@/lib/profile-fields";

interface MatrixField {
  field_key: string;
  question_no: string;
  label: string;
  profile_layer: string;
  required: boolean;
  sensitive: boolean;
  skippable: boolean;
  value: unknown;
  status: string;
  source_type: string | null;
  updated_at: string | null;
}

interface CoverageMatrix {
  user_id: string;
  fields: MatrixField[];
}

interface FieldEvent {
  id: number;
  field_key: string;
  event_type: string;
  old_value: unknown;
  new_value: unknown;
  old_status: string | null;
  new_status: string | null;
  source_type: string | null;
  actor: string;
  created_at: string | null;
}

type ValueType = "string" | "number" | "string_list" | "boolean" | "json";

interface EditorState {
  mode: "edit" | "add";
  fieldKey: string;
  label: string;
  valueType: ValueType;
  draft: string;
  min?: number;
  max?: number;
}

interface Notice {
  text: string;
  tone: "ok" | "error";
}

const LAYERS = [
  { key: "O", label: "客观事实与现状", desc: "基本信息与当下的生活状态" },
  { key: "A", label: "主观体验、能力与关系模式", desc: "性格、经历与相处方式" },
  { key: "F", label: "未来规划与择偶偏好", desc: "对未来的打算与期待" },
] as const;

const STATUS_META: Record<string, { label: string; className: string }> = {
  candidate: { label: "待确认", className: "bg-[#B5A8F7]/15 text-[#B5A8F7]" },
  confirmed: { label: "已确认", className: "bg-emerald-500/15 text-emerald-300" },
  disputed: { label: "有争议", className: "bg-red-500/15 text-red-300" },
  skipped: { label: "已跳过", className: "bg-slate-500/20 text-slate-300" },
  not_applicable: { label: "不适用", className: "bg-white/10 text-[#a5adc2]" },
};

function valueTypeOf(fieldKey: string): ValueType {
  try {
    const meta = getFieldMeta(fieldKey);
    const type = meta.value_type || "string";
    if (type === "number" || type === "string_list" || type === "boolean" || type === "json") {
      return type;
    }
    return "string";
  } catch {
    return "string";
  }
}

function displayValue(value: unknown): string {
  if (value == null) return "";
  if (Array.isArray(value)) return value.map((item) => String(item)).join("、");
  if (typeof value === "boolean") return value ? "是" : "否";
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function formatTime(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function initialDraft(value: unknown, type: ValueType): string {
  if (type === "boolean") {
    if (value === true) return "true";
    if (value === false) return "false";
    return "";
  }
  if (type === "string_list") {
    if (Array.isArray(value)) return value.map((item) => String(item)).join("，");
    return value == null ? "" : String(value);
  }
  if (type === "json") {
    if (value == null) return "";
    try {
      return JSON.stringify(value, null, 2);
    } catch {
      return "";
    }
  }
  return value == null ? "" : String(value);
}

function eventSummary(event: FieldEvent, label: string): { title: string; detail: string } {
  const oldText = displayValue(event.old_value);
  const newText = displayValue(event.new_value);
  let title = `更新了「${label}」`;
  if (event.event_type === "corrected") {
    title = oldText ? `修改了「${label}」` : `补充了「${label}」`;
  } else if (event.event_type === "confirmed") {
    title = `确认了「${label}」`;
  } else if (event.event_type === "deleted") {
    title = `删除了「${label}」`;
  } else if (event.event_type === "candidate_set") {
    title = `记录了「${label}」`;
  }
  let detail = "";
  if (oldText && newText && oldText !== newText) {
    detail = `${oldText} → ${newText}`;
  } else if (newText) {
    detail = newText;
  } else if (oldText) {
    detail = oldText;
  }
  return { title, detail };
}

function parseDraft(editor: EditorState): { value?: unknown; error?: string } {
  const text = editor.draft.trim();
  switch (editor.valueType) {
    case "number": {
      if (!text) return { error: "请输入数字" };
      const num = Number(text);
      if (!Number.isFinite(num)) return { error: "请输入有效的数字" };
      if (typeof editor.min === "number" && num < editor.min) {
        return { error: `不能小于 ${editor.min}` };
      }
      if (typeof editor.max === "number" && num > editor.max) {
        return { error: `不能大于 ${editor.max}` };
      }
      return { value: num };
    }
    case "boolean": {
      if (text !== "true" && text !== "false") return { error: "请选择是或否" };
      return { value: text === "true" };
    }
    case "string_list": {
      const parts = text
        .replace(/[，、；;\n\r]/g, ",")
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean);
      if (parts.length === 0) return { error: "至少填写一项，多项用逗号分隔" };
      return { value: parts };
    }
    case "json": {
      if (!text) return { error: "请输入内容" };
      try {
        return { value: JSON.parse(text) };
      } catch {
        return { error: "内容不是有效的 JSON" };
      }
    }
    default: {
      if (!text) return { error: "内容不能为空" };
      if (text.length > 2000) return { error: "内容不能超过 2000 字" };
      return { value: text };
    }
  }
}

export function MyProfileView() {
  const [matrix, setMatrix] = useState<CoverageMatrix | null>(null);
  const [events, setEvents] = useState<FieldEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [needSession, setNeedSession] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busyKey, setBusyKey] = useState("");
  const [pickerLayer, setPickerLayer] = useState<string | null>(null);
  const [pickerQuery, setPickerQuery] = useState("");
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) setLoading(true);
    setError("");
    try {
      const fetchAll = () =>
        Promise.all([
          fetch(apiPath("/api/profile-fields"), {
            credentials: "include",
            cache: "no-store",
          }),
          fetch(apiPath("/api/profile-fields/events"), {
            credentials: "include",
            cache: "no-store",
          }),
        ]);
      let [matrixRes, eventsRes] = await fetchAll();
      if (matrixRes.status === 401 || eventsRes.status === 401) {
        const guest = await ensureGuestSession();
        if (guest) {
          [matrixRes, eventsRes] = await fetchAll();
        }
      }
      if (matrixRes.status === 401) {
        setNeedSession(true);
        setMatrix(null);
        setEvents([]);
        return;
      }
      if (!matrixRes.ok) {
        const data = (await matrixRes.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || "加载画像失败");
      }
      const matrixData = (await matrixRes.json()) as CoverageMatrix;
      setMatrix(matrixData);
      setNeedSession(false);
      if (eventsRes.ok) {
        const eventData = (await eventsRes.json()) as { events?: FieldEvent[] };
        setEvents(eventData.events || []);
      } else {
        setEvents([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载画像失败");
    } finally {
      if (!opts?.silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 2600);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const layerFields = useCallback(
    (layerKey: string) =>
      (matrix?.fields ?? [])
        .filter((field) => field.profile_layer === layerKey && field.value != null)
        .sort((a, b) => a.question_no.localeCompare(b.question_no)),
    [matrix],
  );

  const missingFields = useMemo(() => {
    if (!matrix || !pickerLayer) return [];
    const query = pickerQuery.trim().toLowerCase();
    return matrix.fields
      .filter((field) => field.profile_layer === pickerLayer && field.value == null)
      .sort((a, b) => a.question_no.localeCompare(b.question_no))
      .filter((field) => {
        if (!query) return true;
        return (
          field.label.toLowerCase().includes(query) ||
          field.field_key.toLowerCase().includes(query) ||
          field.question_no.includes(query)
        );
      });
  }, [matrix, pickerLayer, pickerQuery]);

  const labelByKey = useMemo(() => {
    const map = new Map<string, string>();
    (matrix?.fields ?? []).forEach((field) => map.set(field.field_key, field.label));
    return map;
  }, [matrix]);

  const userEvents = useMemo(
    () => events.filter((event) => event.actor === "user").slice(0, 20),
    [events],
  );

  const totalFilled = useMemo(
    () => (matrix?.fields ?? []).filter((field) => field.value != null).length,
    [matrix],
  );

  const labelFor = (fieldKey: string) => {
    const known = labelByKey.get(fieldKey);
    if (known) return known;
    try {
      return getFieldMeta(fieldKey).label;
    } catch {
      return fieldKey;
    }
  };

  const openPicker = (layerKey: string) => {
    setPickerLayer(layerKey);
    setPickerQuery("");
  };

  const openEditor = (field: MatrixField, mode: "edit" | "add") => {
    const type = valueTypeOf(field.field_key);
    let label = field.label;
    let min: number | undefined;
    let max: number | undefined;
    try {
      const meta = getFieldMeta(field.field_key);
      label = meta.label || label;
      if (typeof meta.extra?.min === "number") min = meta.extra.min;
      if (typeof meta.extra?.max === "number") max = meta.extra.max;
    } catch {
      /* keep matrix label */
    }
    setPickerLayer(null);
    setSaveError("");
    setEditor({
      mode,
      fieldKey: field.field_key,
      label,
      valueType: type,
      draft: initialDraft(field.value, type),
      min,
      max,
    });
  };

  const closeEditor = () => {
    if (saving) return;
    setEditor(null);
    setSaveError("");
  };

  const saveEditor = async () => {
    if (!editor || saving) return;
    const parsed = parseDraft(editor);
    if (parsed.error) {
      setSaveError(parsed.error);
      return;
    }
    setSaving(true);
    setSaveError("");
    try {
      const res = await fetch(
        apiPath(`/api/profile-fields/${encodeURIComponent(editor.fieldKey)}`),
        {
          method: "PATCH",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "correct", value: parsed.value }),
        },
      );
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        if (res.status === 401) {
          setSaveError("登录状态已失效，请先回首页重新开始");
        } else {
          setSaveError(data.error || "保存失败，请稍后再试");
        }
        return;
      }
      const wasAdd = editor.mode === "add";
      const label = editor.label;
      setEditor(null);
      setNotice({ text: wasAdd ? `已添加「${label}」` : `已保存「${label}」`, tone: "ok" });
      await load({ silent: true });
    } catch {
      setSaveError("网络异常，请稍后再试");
    } finally {
      setSaving(false);
    }
  };

  const confirmField = async (field: MatrixField) => {
    if (busyKey) return;
    setBusyKey(field.field_key);
    try {
      const res = await fetch(
        apiPath(`/api/profile-fields/${encodeURIComponent(field.field_key)}`),
        {
          method: "PATCH",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "confirm", value: field.value }),
        },
      );
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setNotice({ text: data.error || "确认失败，请稍后再试", tone: "error" });
        return;
      }
      setNotice({ text: `已确认「${field.label}」`, tone: "ok" });
      await load({ silent: true });
    } catch {
      setNotice({ text: "网络异常，请稍后再试", tone: "error" });
    } finally {
      setBusyKey("");
    }
  };

  const editorTitle = editor
    ? editor.mode === "add"
      ? `添加「${editor.label}」`
      : `修改「${editor.label}」`
    : "";

  return (
    <div className="min-h-[100dvh] bg-[#080b16] text-[#F5F7FF]">
      <div className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col">
        <header
          className="sticky top-0 z-30 flex shrink-0 items-center gap-2 border-b border-white/5 bg-[#080b16]/90 px-4 pb-3 backdrop-blur-xl"
          style={{
            paddingTop:
              "calc(0.9rem + var(--ha2-safe-top, env(safe-area-inset-top, 0px)))",
          }}
        >
          <Link
            href="/"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#a5adc2] hover:bg-white/5 hover:text-[#F5F7FF]"
            aria-label="返回首页"
            title="返回首页"
          >
            <Home className="h-5 w-5" />
          </Link>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-base font-medium text-[#F5F7FF]">我的画像</h1>
            {matrix ? (
              <p className="truncate text-[11px] text-[#a5adc2]">
                已记录 {totalFilled} 项 · 随时可以补充或修改
              </p>
            ) : null}
          </div>
          <Link
            href="/profile"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#a5adc2] hover:bg-white/5 hover:text-[#F5F7FF]"
            aria-label="档案建设与设置"
            title="档案建设与设置"
          >
            <Settings className="h-5 w-5" />
          </Link>
        </header>

        <main
          className="flex-1 px-4 py-4"
          style={{
            paddingBottom:
              "calc(2rem + env(safe-area-inset-bottom, 0px))",
          }}
        >
          <div className="mb-5 rounded-2xl border border-[#B5A8F7]/20 bg-gradient-to-br from-[#B5A8F7]/10 to-[#B5A8F7]/10 px-4 py-3.5">
            <p className="text-[13px] leading-relaxed text-[#F5F7FF]">
              画像由 AI 在聊天中慢慢整理，你可以在这里补充或修改任意一项。
            </p>
            <p className="mt-1 text-[12px] leading-relaxed text-[#a5adc2]">
              保存后以你写的内容为准，AI 之后不会再覆盖你改过的条目。
            </p>
          </div>

          {loading ? (
            <div className="space-y-3" aria-label="正在加载画像">
              {[0, 1, 2, 3].map((index) => (
                <div
                  key={index}
                  className="h-[86px] animate-pulse rounded-2xl border border-white/[0.06] bg-white/[0.03]"
                />
              ))}
            </div>
          ) : needSession ? (
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-5 py-8 text-center">
              <p className="text-sm text-[#F5F7FF]">还没有开始聊天</p>
              <p className="mt-2 text-xs leading-5 text-[#a5adc2]">
                先在首页和 VIA 聊一聊，画像才会慢慢建立起来。
              </p>
              <Link
                href="/"
                className="mt-4 inline-flex h-10 items-center justify-center rounded-full bg-[#B5A8F7] px-5 text-[13px] font-medium text-[#080b16]"
              >
                去首页开始
              </Link>
            </div>
          ) : error ? (
            <div className="rounded-2xl border border-red-400/20 bg-red-500/10 px-5 py-6 text-center">
              <p className="text-sm text-[#F5F7FF]">{error}</p>
              <button
                type="button"
                onClick={() => void load()}
                className="mt-3 inline-flex h-9 items-center justify-center rounded-full border border-white/10 bg-white/5 px-4 text-[12px] text-[#F5F7FF] hover:bg-white/10"
              >
                重新加载
              </button>
            </div>
          ) : (
            <>
              {LAYERS.map((layer) => {
                const fields = layerFields(layer.key);
                return (
                  <section key={layer.key} className="mb-6">
                    <div className="mb-2.5 flex items-end justify-between gap-2 px-1">
                      <div className="min-w-0">
                        <h2 className="text-[14px] font-medium text-[#F5F7FF]">{layer.label}</h2>
                        <p className="mt-0.5 text-[11px] text-[#a5adc2]">{layer.desc}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => openPicker(layer.key)}
                        className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-white/10 bg-white/5 px-3 text-[12px] text-[#B5A8F7] transition hover:bg-white/10"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        添加
                      </button>
                    </div>
                    {fields.length === 0 ? (
                      <p className="rounded-2xl border border-dashed border-white/10 px-4 py-4 text-[12px] text-[#a5adc2]">
                        这一部分还没有内容，聊过之后会出现在这里，也可以点右上角「添加」自己写。
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {fields.map((field) => {
                          const status = STATUS_META[field.status];
                          const isUserSet = field.source_type === "C";
                          return (
                            <article
                              key={field.field_key}
                              className="rounded-2xl border border-white/[0.07] bg-white/[0.035] px-4 py-3.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <p className="min-w-0 truncate text-[12px] text-[#a5adc2]">
                                  {field.label}
                                </p>
                                <div className="flex shrink-0 items-center gap-1.5">
                                  {isUserSet ? (
                                    <span className="inline-flex items-center rounded-full bg-[#B5A8F7]/15 px-2 py-0.5 text-[10px] text-[#B5A8F7]">
                                      以你为准
                                    </span>
                                  ) : null}
                                  {status ? (
                                    <span
                                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] ${status.className}`}
                                    >
                                      {status.label}
                                    </span>
                                  ) : null}
                                </div>
                              </div>
                              <p className="mt-1.5 whitespace-pre-wrap break-words text-[15px] leading-relaxed text-[#F5F7FF]">
                                {displayValue(field.value)}
                              </p>
                              <div className="mt-2.5 flex items-center justify-end gap-2">
                                {field.status === "candidate" ? (
                                  <button
                                    type="button"
                                    disabled={busyKey === field.field_key}
                                    onClick={() => void confirmField(field)}
                                    className="inline-flex h-8 items-center gap-1 rounded-full border border-emerald-400/20 bg-emerald-500/10 px-3 text-[12px] text-emerald-300 transition hover:bg-emerald-500/20 disabled:opacity-50"
                                  >
                                    <Check className="h-3.5 w-3.5" />
                                    {busyKey === field.field_key ? "确认中…" : "确认"}
                                  </button>
                                ) : null}
                                <button
                                  type="button"
                                  onClick={() => openEditor(field, "edit")}
                                  className="inline-flex h-8 items-center gap-1 rounded-full border border-white/10 bg-white/5 px-3 text-[12px] text-[#F5F7FF] transition hover:bg-white/10"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                  修改
                                </button>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </section>
                );
              })}

              <section className="mt-2">
                <h2 className="mb-2.5 px-1 text-[14px] font-medium text-[#F5F7FF]">修改记录</h2>
                {userEvents.length === 0 ? (
                  <p className="rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-4 text-[12px] leading-relaxed text-[#a5adc2]">
                    你确认或修改的每一项都会记在这里，方便随时回看。
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {userEvents.map((event) => {
                      const label = labelFor(event.field_key);
                      const { title, detail } = eventSummary(event, label);
                      return (
                        <li
                          key={event.id}
                          className="rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-3"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <p className="min-w-0 break-words text-[13px] text-[#F5F7FF]">{title}</p>
                            <time className="shrink-0 text-[11px] text-[#a5adc2]">
                              {formatTime(event.created_at)}
                            </time>
                          </div>
                          {detail ? (
                            <p className="mt-1 line-clamp-2 break-words text-[12px] leading-relaxed text-[#a5adc2]">
                              {detail}
                            </p>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            </>
          )}
        </main>
      </div>

      {pickerLayer ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label="添加画像条目"
          onClick={() => setPickerLayer(null)}
        >
          <div
            className="flex max-h-[82dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-white/10 bg-[#151126] shadow-2xl sm:rounded-3xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex shrink-0 items-center justify-between gap-2 px-5 pb-2 pt-4">
              <div className="min-w-0">
                <h3 className="text-[15px] font-medium text-[#F5F7FF]">
                  {LAYERS.find((layer) => layer.key === pickerLayer)?.label || "添加一项"}
                </h3>
                <p className="mt-0.5 text-[11px] text-[#a5adc2]">选择要添加到画像里的内容</p>
              </div>
              <button
                type="button"
                onClick={() => setPickerLayer(null)}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#a5adc2] hover:bg-white/5 hover:text-[#F5F7FF]"
                aria-label="关闭"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="shrink-0 px-5 pb-3">
              <div className="flex h-10 items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3">
                <Search className="h-4 w-4 shrink-0 text-[#a5adc2]" />
                <input
                  value={pickerQuery}
                  onChange={(event) => setPickerQuery(event.target.value)}
                  placeholder="搜索"
                  aria-label="搜索要添加的内容"
                  className="min-w-0 flex-1 bg-transparent text-[13px] text-[#F5F7FF] outline-none placeholder:text-[#a5adc2]"
                />
              </div>
            </div>
            <div
              className="min-h-0 flex-1 overflow-y-auto px-3 pb-4"
              style={{ WebkitOverflowScrolling: "touch" }}
            >
              {missingFields.length === 0 ? (
                <p className="px-2 py-6 text-center text-[12px] text-[#a5adc2]">
                  {pickerQuery.trim() ? "没有找到匹配的内容" : "这一部分已经填满了"}
                </p>
              ) : (
                <div className="space-y-1">
                  {missingFields.map((field) => (
                    <button
                      key={field.field_key}
                      type="button"
                      onClick={() => openEditor(field, "add")}
                      className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-3 text-left transition hover:bg-white/5"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-[13px] text-[#F5F7FF]">
                          {field.label}
                        </span>
                        <span className="mt-0.5 block truncate text-[11px] text-[#a5adc2]">
                          {field.required ? "常被问到" : "选填"}
                        </span>
                      </span>
                      <Plus className="h-4 w-4 shrink-0 text-[#B5A8F7]" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {editor ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label={editorTitle}
          onClick={closeEditor}
        >
          <div
            className="flex max-h-[86dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-white/10 bg-[#151126] shadow-2xl sm:rounded-3xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex shrink-0 items-center justify-between gap-2 px-5 pb-2 pt-4">
              <h3 className="min-w-0 truncate text-[15px] font-medium text-[#F5F7FF]">
                {editorTitle}
              </h3>
              <button
                type="button"
                onClick={closeEditor}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#a5adc2] hover:bg-white/5 hover:text-[#F5F7FF]"
                aria-label="关闭"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-2">
              {editor.valueType === "boolean" ? (
                <div className="flex gap-2">
                  {[
                    { value: "true", label: "是" },
                    { value: "false", label: "否" },
                  ].map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setEditor({ ...editor, draft: option.value })}
                      aria-pressed={editor.draft === option.value}
                      className={`h-10 flex-1 rounded-xl border text-[13px] transition ${
                        editor.draft === option.value
                          ? "border-[#B5A8F7] bg-[#B5A8F7]/15 text-[#B5A8F7]"
                          : "border-white/10 bg-white/5 text-[#a5adc2] hover:bg-white/10"
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              ) : editor.valueType === "number" ? (
                <>
                  <input
                    type="number"
                    inputMode="numeric"
                    value={editor.draft}
                    onChange={(event) => setEditor({ ...editor, draft: event.target.value })}
                    placeholder={
                      typeof editor.min === "number" && typeof editor.max === "number"
                        ? `${editor.min} - ${editor.max}`
                        : "请输入数字"
                    }
                    aria-label={editor.label}
                    className="h-11 w-full rounded-xl border border-white/10 bg-white/5 px-3 text-[14px] text-[#F5F7FF] outline-none placeholder:text-[#a5adc2] focus:border-[#B5A8F7]/50"
                  />
                  {typeof editor.min === "number" || typeof editor.max === "number" ? (
                    <p className="mt-2 text-[11px] text-[#a5adc2]">
                      范围：{editor.min ?? "不限"} - {editor.max ?? "不限"}
                    </p>
                  ) : null}
                </>
              ) : (
                <textarea
                  value={editor.draft}
                  onChange={(event) => setEditor({ ...editor, draft: event.target.value })}
                  rows={editor.valueType === "string" ? 4 : 5}
                  placeholder={
                    editor.valueType === "string_list"
                      ? "多项用逗号或换行分隔"
                      : editor.valueType === "json"
                        ? "请输入 JSON"
                        : "写你想让 VIA 记住的内容"
                  }
                  aria-label={editor.label}
                  className="w-full resize-y rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-[14px] leading-relaxed text-[#F5F7FF] outline-none placeholder:text-[#a5adc2] focus:border-[#B5A8F7]/50"
                />
              )}
              {editor.valueType === "string_list" ? (
                <p className="mt-2 text-[11px] text-[#a5adc2]">多项用逗号或换行分隔</p>
              ) : null}
              {saveError ? (
                <p className="mt-3 rounded-xl border border-red-400/20 bg-red-500/10 px-3 py-2 text-[12px] text-red-300">
                  {saveError}
                </p>
              ) : null}
            </div>
            <div className="flex shrink-0 items-center justify-end gap-2 px-5 pb-5 pt-3">
              <button
                type="button"
                onClick={closeEditor}
                disabled={saving}
                className="inline-flex h-10 items-center justify-center rounded-full border border-white/10 bg-white/5 px-5 text-[13px] text-[#F5F7FF] transition hover:bg-white/10 disabled:opacity-50"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => void saveEditor()}
                disabled={saving}
                className="inline-flex h-10 items-center justify-center rounded-full bg-[#B5A8F7] px-6 text-[13px] font-medium text-[#080b16] transition hover:bg-[#c6bdfa] disabled:opacity-60"
              >
                {saving ? "保存中…" : "保存"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {notice ? (
        <div
          role="status"
          className={`fixed bottom-6 left-1/2 z-40 -translate-x-1/2 whitespace-nowrap rounded-full px-4 py-2 text-[13px] font-medium shadow-lg ${
            notice.tone === "error"
              ? "bg-red-400 text-[#1a0b0b]"
              : "bg-[#B5A8F7] text-[#080b16]"
          }`}
        >
          {notice.text}
        </div>
      ) : null}
    </div>
  );
}
