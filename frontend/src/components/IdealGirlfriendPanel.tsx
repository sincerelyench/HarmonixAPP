import { useCallback, useEffect, useRef, useState } from "react";
import { useToastStore } from "../store/toast";
import {
  getIdealGirlfriendProfile,
  getIdealGirlfriendSession,
  putIdealGirlfriendProfile,
  streamIdealGirlfriendChat,
  uploadIdealGirlfriendPhoto,
  type IdealGirlfriendProfile,
} from "../api/idealGirlfriend";
import {
  IDEAL_GF_PERSONALITY_TAGS,
  idealPartnerCopy,
  isIdealGirlfriendProfileReady,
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

  const ready = isIdealGirlfriendProfileReady({
    description,
    personality_tags: tags,
    personality_text: personalityText,
  });

  const load = useCallback(async () => {
    try {
      const p = await getIdealGirlfriendProfile();
      setProfile(p);
      setDescription(p.description || "");
      setPersonalityText(p.personality_text || "");
      setTags(p.personality_tags || []);
      setPhotoUrl(p.photo_url);
      setEditing(!p.ready);
      if (p.ready) {
        const session = await getIdealGirlfriendSession();
        setSessionId(session.session_id);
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

  const saveProfile = async () => {
    if (!ready) {
      pushToast("error", "请填写理想对象描述，并选择性格标签或补充性格文字");
      return;
    }
    setSaving(true);
    try {
      const p = await putIdealGirlfriendProfile({
        description: description.trim(),
        personality_tags: tags,
        personality_text: personalityText.trim(),
        photo_url: photoUrl,
      });
      setProfile(p);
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
      pushToast("success", "照片已上传");
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "照片上传失败");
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
              先创建你的理想对象档案（描述 + 性格 + 可选照片），再开始互动演练。不做匹配打分。
            </p>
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
              <span className="text-[11px] font-semibold text-slate-500">性格标签</span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {IDEAL_GF_PERSONALITY_TAGS.map((tag) => {
                  const on = tags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleTag(tag)}
                      className="px-2.5 py-1 rounded-full text-[11px] font-semibold"
                      style={
                        on
                          ? { background: "#8B3A3A", color: "white" }
                          : { background: "#F1F5F9", color: "#64748b" }
                      }
                    >
                      {tag}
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
                placeholder="自由描述性格…"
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
                  {uploading ? "上传中…" : "上传形象参考照片"}
                </button>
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
              disabled={saving || !ready}
              onClick={() => void saveProfile()}
              className="w-full py-2.5 rounded-xl text-xs font-semibold text-white disabled:opacity-40"
              style={{ background: "linear-gradient(135deg, #C4786B, #8B3A3A)" }}
            >
              {saving ? "保存中…" : "保存并开始互动"}
            </button>
          </div>
        )}

        {!editing && profile?.ready && (
          <div className="mt-2 text-xs text-slate-600 space-y-1">
            <p className="line-clamp-2">{profile.description}</p>
            <p className="text-slate-400">
              {(profile.personality_tags || []).join(" · ") || "无标签"}
              {profile.photo_url ? " · 已上传照片" : ""}
            </p>
          </div>
        )}
      </div>

      {profile?.ready && !editing && (
        <>
          <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-2 min-h-0">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex mb-3 ${msg.from === "user" ? "justify-end" : "justify-start"}`}
              >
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
