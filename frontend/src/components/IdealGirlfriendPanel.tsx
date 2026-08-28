import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useToastStore } from "../store/toast";
import {
  getIdealGirlfriendProfile,
  getIdealGirlfriendSession,
  putIdealGirlfriendProfile,
  streamIdealGirlfriendChat,
  uploadIdealGirlfriendPhoto,
  deleteIdealGirlfriendPhoto,
  type IdealGirlfriendProfile,
} from "../api/idealGirlfriend";
import {
  IDEAL_GF_PERSONALITY_TAGS,
  idealPartnerCopy,
} from "../utils/aiTab";

type Message = {
  id: number;
  from: "ai" | "user";
  text: string;
  streaming?: boolean;
};

type Props = {
  active: boolean;
  gender?: string | null;
};

function portraitSourceLine(profile: IdealGirlfriendProfile | null): string {
  const p = profile?.portrait;
  if (!p) return "";
  const bits: string[] = [];
  if (p.ideal_partner_profile?.length) {
    bits.push(`理想对象：${p.ideal_partner_profile.slice(0, 4).join("、")}`);
  }
  if (p.relationship_priorities?.length) {
    bits.push(`优先级：${p.relationship_priorities.slice(0, 3).join("、")}`);
  }
  if (p.self_profile?.length) {
    bits.push(`沟通画像：${p.self_profile.slice(0, 3).join("、")}`);
  }
  return bits.join(" · ");
}

export function IdealGirlfriendPanel({ active, gender }: Props) {
  const pushToast = useToastStore((s) => s.push);
  const copy = idealPartnerCopy(gender);
  const [profile, setProfile] = useState<IdealGirlfriendProfile | null>(null);
  const [editing, setEditing] = useState(true);
  const [description, setDescription] = useState("");
  const [personalityText, setPersonalityText] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const chipTags = useMemo(() => {
    const suggested = profile?.suggested_personality_tags?.filter(Boolean) ?? [];
    if (suggested.length) {
      return Array.from(new Set([...suggested, ...IDEAL_GF_PERSONALITY_TAGS])).slice(0, 16);
    }
    return [...IDEAL_GF_PERSONALITY_TAGS];
  }, [profile?.suggested_personality_tags]);

  const portraitLine = portraitSourceLine(profile);
  const hasPortrait = Boolean(
    profile?.portrait &&
      ((profile.portrait.ideal_partner_profile?.length ?? 0) > 0 ||
        (profile.portrait.relationship_priorities?.length ?? 0) > 0 ||
        ((profile.portrait.self_profile?.length ?? 0) > 0 &&
          (profile.portrait.trait_highlights?.length ?? 0) > 0)),
  );

  const canSave =
    description.trim().length >= 4 &&
    (tags.length > 0 || personalityText.trim().length >= 2 || hasPortrait);

  const applyProfileState = (p: IdealGirlfriendProfile, preferSuggested: boolean) => {
    setProfile(p);
    const nextDesc =
      p.description ||
      (preferSuggested || !p.description ? p.suggested_description || "" : "") ||
      "";
    const nextText =
      p.personality_text ||
      (preferSuggested || !p.personality_text ? p.suggested_personality_text || "" : "") ||
      "";
    const nextTags =
      (p.personality_tags?.length
        ? p.personality_tags
        : preferSuggested
          ? p.suggested_personality_tags || []
          : []) || [];
    setDescription(p.description || (preferSuggested ? nextDesc : "") || "");
    setPersonalityText(p.personality_text || (preferSuggested ? nextText : "") || "");
    setTags(
      p.personality_tags?.length
        ? p.personality_tags
        : preferSuggested
          ? nextTags
          : p.personality_tags || [],
    );
    // Prefer showing suggested when stored personality empty.
    if (!p.personality_tags?.length && (p.suggested_personality_tags?.length ?? 0) > 0) {
      setTags(p.suggested_personality_tags || []);
    }
    if (!p.personality_text?.trim() && p.suggested_personality_text) {
      setPersonalityText(p.suggested_personality_text);
    }
    if (!p.description?.trim() && p.suggested_description) {
      setDescription(p.suggested_description);
    }
    setPhotoUrl(p.photo_url);
  };

  const load = useCallback(async () => {
    try {
      const p = await getIdealGirlfriendProfile();
      applyProfileState(p, true);
      setEditing(!p.ready);
      if (p.ready) {
        const session = await getIdealGirlfriendSession();
        setSessionId(session.session_id);
        if (session.photo_url) setPhotoUrl(session.photo_url);
        if (session.history?.length) {
          setMessages(
            session.history.map((h, i) => ({
              id: i,
              from: h.role === "assistant" || h.role === "ai" ? "ai" : "user",
              text: h.content,
            })),
          );
        } else if (session.opening_message) {
          setMessages([{ id: 0, from: "ai", text: session.opening_message }]);
        }
      } else {
        setMessages([]);
        setSessionId(null);
      }
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : copy.loadError);
    }
  }, [pushToast, copy.loadError]);

  useEffect(() => {
    if (active) void load();
  }, [active, load]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, isStreaming]);

  const toggleTag = (tag: string) => {
    setTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag].slice(0, 12)));
  };

  const applyPortrait = async () => {
    setSaving(true);
    try {
      const p = await putIdealGirlfriendProfile({
        description: description.trim(),
        personality_tags: tags,
        personality_text: personalityText.trim(),
        photo_url: photoUrl,
        apply_portrait: true,
      });
      applyProfileState(p, true);
      pushToast("success", "已应用理想对象画像性格");
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "应用画像失败");
    } finally {
      setSaving(false);
    }
  };

  const saveProfile = async () => {
    if (!canSave) {
      pushToast(
        "error",
        hasPortrait
          ? "请填写理想对象描述（可点「应用画像性格」自动填入性格）"
          : "画像不足：请先完善档案中的理想对象偏好/优先级，或填写描述与性格",
      );
      return;
    }
    setSaving(true);
    try {
      const p = await putIdealGirlfriendProfile({
        description: description.trim(),
        personality_tags: tags,
        personality_text: personalityText.trim(),
        photo_url: photoUrl,
        apply_portrait: !tags.length && !personalityText.trim(),
      });
      setProfile(p);
      if (!p.ready) {
        pushToast(
          "error",
          "档案未就绪：需要沟通画像/理想对象偏好/优先级作为性格来源，并填写有效描述",
        );
        setEditing(true);
        return;
      }
      setEditing(false);
      pushToast("success", "理想对象档案已保存");
      const session = await getIdealGirlfriendSession();
      setSessionId(session.session_id);
      if (session.opening_message) {
        setMessages([{ id: 0, from: "ai", text: session.opening_message }]);
      }
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "保存失败");
    } finally {
      setSaving(false);
    }
  };

  const onPickPhoto = async (file: File | null) => {
    if (!file) return;
    setUploading(true);
    try {
      const res = await uploadIdealGirlfriendPhoto(file);
      setPhotoUrl(res.photo_url);
      setProfile(res.profile);
      pushToast("success", "照片已上传，将作为虚拟伴侣形象");
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "照片上传失败");
    } finally {
      setUploading(false);
    }
  };

  const onClearPhoto = async () => {
    setUploading(true);
    try {
      const p = await deleteIdealGirlfriendPhoto();
      applyProfileState(p, false);
      pushToast("success", "已移除形象照片");
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "移除失败");
    } finally {
      setUploading(false);
    }
  };

  const handleSend = () => {
    const text = draft.trim();
    if (!text || isStreaming || !profile?.ready) return;
    const userMsgId = Date.now();
    const aiMsgId = userMsgId + 1;
    setMessages((prev) => [
      ...prev,
      { id: userMsgId, from: "user", text },
      { id: aiMsgId, from: "ai", text: "", streaming: true },
    ]);
    setDraft("");
    setIsStreaming(true);
    abortRef.current?.abort();
    abortRef.current = streamIdealGirlfriendChat(
      text,
      sessionId,
      (chunk) => {
        setMessages((prev) =>
          prev.map((m) => (m.id === aiMsgId ? { ...m, text: m.text + chunk } : m)),
        );
      },
      (meta) => setSessionId(meta.session_id),
      () => {
        setMessages((prev) =>
          prev.map((m) => (m.id === aiMsgId ? { ...m, streaming: false } : m)),
        );
        setIsStreaming(false);
      },
      (errMsg) => {
        setMessages((prev) =>
          prev.map((m) => (m.id === aiMsgId ? { ...m, text: errMsg, streaming: false } : m)),
        );
        setIsStreaming(false);
      },
    );
  };

  if (!active) return null;

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <div className="mx-4 mb-2 px-4 py-3 rounded-2xl bg-white shadow-sm shrink-0">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-sm font-bold text-slate-800">{copy.pageTitle}</p>
            <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
              初始人设来自档案理想对象画像；可上传照片作为虚拟伴侣形象并对话。不做匹配打分。
            </p>
            {portraitLine ? (
              <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">{portraitLine}</p>
            ) : (
              <p className="text-[11px] text-amber-700/80 mt-1.5 leading-relaxed">
                暂无足够画像来源，请先在「完善档案」中补充理想对象偏好与优先级。
              </p>
            )}
          </div>
          {profile?.ready && !editing && (
            <button
              type="button"
              className="text-[11px] font-semibold text-[#8B3A3A] whitespace-nowrap"
              onClick={() => setEditing(true)}
            >
              编辑档案
            </button>
          )}
        </div>

        {editing && (
          <div className="mt-3 space-y-3">
            <label className="block">
              <span className="text-[11px] font-semibold text-slate-500">理想对象描述</span>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                placeholder="外貌、气质、价值观、相处方式…"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              />
            </label>
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-slate-500">性格标签（画像建议优先）</span>
                <button
                  type="button"
                  disabled={saving || !hasPortrait}
                  onClick={() => void applyPortrait()}
                  className="text-[11px] font-semibold text-[#8B3A3A] disabled:opacity-40"
                >
                  应用画像性格
                </button>
              </div>
              <p className="mt-1 text-[10px] text-slate-400">点选添加，再点或点 × 删除</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {chipTags.map((tag) => {
                  const on = tags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleTag(tag)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold"
                      style={
                        on
                          ? { background: "#8B3A3A", color: "white" }
                          : { background: "#F1F5F9", color: "#64748b" }
                      }
                      aria-pressed={on}
                      title={on ? `移除「${tag}」` : `添加「${tag}」`}
                    >
                      <span>{tag}</span>
                      {on ? <span className="text-[13px] leading-none opacity-90" aria-hidden>×</span> : null}
                    </button>
                  );
                })}
              </div>
            </div>
            <label className="block">
              <span className="text-[11px] font-semibold text-slate-500">性格补充</span>
              <input
                value={personalityText}
                onChange={(e) => setPersonalityText(e.target.value)}
                placeholder="画像建议会自动填入，可微调…"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              />
            </label>
            <div className="flex items-center gap-3">
              {photoUrl ? (
                <img src={photoUrl} alt="理想形象" className="w-14 h-14 rounded-xl object-cover" />
              ) : (
                <div className="w-14 h-14 rounded-xl bg-slate-100 flex items-center justify-center text-[10px] text-slate-400">
                  无照片
                </div>
              )}
              <div className="flex flex-col gap-1">
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileRef.current?.click()}
                  className="text-xs font-semibold text-[#8B3A3A]"
                >
                  {uploading ? "上传中…" : photoUrl ? "更换形象参考照片" : "上传形象参考照片"}
                </button>
                {photoUrl ? (
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => void onClearPhoto()}
                    className="text-[11px] text-slate-400 text-left"
                  >
                    移除照片
                  </button>
                ) : null}
                <p className="text-[10px] text-slate-400">照片仅作虚拟伴侣形象参考，不做匹配打分</p>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
                  className="hidden"
                  onChange={(e) => void onPickPhoto(e.target.files?.[0] ?? null)}
                />
              </div>
            </div>
            <button
              type="button"
              disabled={saving || !canSave}
              onClick={() => void saveProfile()}
              className="w-full py-2.5 rounded-xl text-xs font-semibold text-white disabled:opacity-40"
              style={{ background: "linear-gradient(135deg, #C4786B, #8B3A3A)" }}
            >
              {saving ? "保存中…" : "保存并开始互动"}
            </button>
          </div>
        )}

        {!editing && profile?.ready && (
          <div className="mt-2 flex items-start gap-3">
            {photoUrl ? (
              <img
                src={photoUrl}
                alt="虚拟伴侣"
                className="w-14 h-14 rounded-2xl object-cover shrink-0"
              />
            ) : (
              <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center text-lg shrink-0">
                ✨
              </div>
            )}
            <div className="text-xs text-slate-600 space-y-1 min-w-0">
              <p className="font-semibold text-slate-800">{copy.pageTitle}</p>
              <p className="line-clamp-2">
                {profile.effective_description || profile.description}
              </p>
              <p className="text-slate-400">
                {(profile.effective_personality_tags || profile.personality_tags || []).join(" · ") ||
                  "无标签"}
                {profile.personality_from_portrait ? " · 性格来自画像" : ""}
                {profile.photo_url ? " · 形象参考已设" : ""}
              </p>
            </div>
          </div>
        )}
      </div>

      {profile?.ready && !editing && (
        <>
          <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-2 min-h-0">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex mb-3 gap-2 ${msg.from === "user" ? "justify-end" : "justify-start"}`}
              >
                {msg.from === "ai" ? (
                  photoUrl ? (
                    <img
                      src={photoUrl}
                      alt=""
                      className="w-8 h-8 rounded-full object-cover shrink-0 mt-0.5"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-xs shrink-0 mt-0.5">
                      ✨
                    </div>
                  )
                ) : null}
                <div
                  className="max-w-[80%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed"
                  style={
                    msg.from === "user"
                      ? {
                          background: "linear-gradient(135deg, #C4786B, #8B3A3A)",
                          color: "white",
                          borderBottomRightRadius: 4,
                        }
                      : {
                          background: "white",
                          color: "#1e293b",
                          borderBottomLeftRadius: 4,
                          boxShadow: "0 2px 8px rgba(15,23,42,0.07)",
                        }
                  }
                >
                  {msg.text || (msg.streaming ? "…" : "—")}
                </div>
              </div>
            ))}
          </div>
          <div className="shrink-0 px-4 pb-4 pt-2 bg-white/95 border-t border-slate-100">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder="和你的理想对象聊聊…"
                className="flex-1 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:outline-none focus:border-rose-300"
              />
              <button
                type="button"
                onClick={handleSend}
                disabled={!draft.trim() || isStreaming}
                className="px-4 py-2.5 rounded-2xl text-xs font-semibold text-white disabled:opacity-40"
                style={{ background: "linear-gradient(135deg, #C4786B, #8B3A3A)" }}
              >
                发送
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
