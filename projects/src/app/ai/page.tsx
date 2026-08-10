"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { VoiceInput } from "@/components/voice-input";
import { TextInputDialog } from "@/components/text-input-dialog";
import { BottomNav } from "@/components/bottom-nav";
import { useAuth } from "@/lib/auth-context";
import { apiPath } from "@/lib/base-path";
import {
  AI_TAB_MODES,
  IDEAL_GF_PERSONALITY_TAGS,
  MODE_SYSTEM_PROMPTS,
  PLAN_PAGE_TITLE,
  aiTabLabel,
  defaultAITabMode,
  idealPartnerCopy,
  isArchiveCompleteFromProfile,
  isIdealGirlfriendProfileReady,
  inferCoveredFromMessages,
  archiveTopicLabel,
  buildCompanionSystemPrompt,
  buildIdealGirlfriendSystemPrompt,
  buildListeningReflectionPrompt,
  type AITabMode,
} from "@/lib/ai-tab";

type LocalPlanTask = { id: string; title: string; status: "pending" | "done" };
type LocalIdealProfile = {
  description: string;
  personality_tags: string[];
  personality_text: string;
};
import { Sparkles, Loader2, MessageCircle, Phone, AudioWaveform, X } from "lucide-react";

interface Message {
  role: "user" | "assistant";
  content: string;
}

type ListeningKind = "listening" | "companion" | null;

export default function AITabPage() {
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const archiveComplete = isArchiveCompleteFromProfile(user?.profile ?? null);

  const [aiMode, setAiMode] = useState<AITabMode>("companion");
  const [didDefault, setDidDefault] = useState(false);
  const [messagesByMode, setMessagesByMode] = useState<Record<AITabMode, Message[]>>({
    archive: [{ role: "assistant", content: "你好，我们开始建立你的档案吧。你最近的工作生活节奏是怎样的？" }],
    companion: [{ role: "assistant", content: "我在。想先听听你最近在感情或关系里，哪一件事最牵动情绪？" }],
    plan: [{ role: "assistant", content: "我们来一起找找你想提升的吸引力与关系方向。你最近在感情里最卡住的是什么？" }],
    ideal_girlfriend: [
      {
        role: "assistant",
        content:
          "先完善你的理想对象档案：描述外貌气质与价值观，选性格标签或补充性格。保存后我们再开始互动。",
      },
    ],
  });
  const [planConfirmed, setPlanConfirmed] = useState(false);
  const [planTasks, setPlanTasks] = useState<LocalPlanTask[]>([]);
  const [idealEditing, setIdealEditing] = useState(true);
  const [idealDescription, setIdealDescription] = useState("");
  const [idealPersonalityText, setIdealPersonalityText] = useState("");
  const [idealTags, setIdealTags] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [textDialogOpen, setTextDialogOpen] = useState(false);
  const [listening, setListening] = useState<ListeningKind>(null);
  const [listenLog, setListenLog] = useState<Message[]>([]);
  const [listenBusy, setListenBusy] = useState(false);
  const [liveCaption, setLiveCaption] = useState("");
  const [coverageTip, setCoverageTip] = useState<string | null>(null);
  const [voiceFinishSignal, setVoiceFinishSignal] = useState(0);
  const voiceRecordingRef = useRef(false);
  const coveredKeysRef = useRef<string[]>([]);
  const coverageTipTimerRef = useRef<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
  }, [authLoading, router, user]);

  useEffect(() => {
    if (!user || didDefault) return;
    setAiMode(defaultAITabMode(archiveComplete));
    setDidDefault(true);
  }, [user, archiveComplete, didDefault]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messagesByMode, aiMode, listenLog]);

  const messages = messagesByMode[aiMode];

  const sendMessage = useCallback(
    async (text: string, mode: AITabMode = aiMode) => {
      if (!text.trim() || loading) return;
      const userMsg: Message = { role: "user", content: text };
      setMessagesByMode((prev) => ({
        ...prev,
        [mode]: [...prev[mode], userMsg],
      }));
      if (mode === "archive" || mode === "companion") {
        const history = [...messagesByMode[mode], userMsg];
        const nextCovered = inferCoveredFromMessages(history);
        const oldSet = new Set(coveredKeysRef.current);
        const newly = nextCovered.find((k) => !oldSet.has(k));
        coveredKeysRef.current = nextCovered;
        if (newly) {
          setCoverageTip(`对你的「${archiveTopicLabel(newly)}」了解增加了`);
          if (coverageTipTimerRef.current != null) window.clearTimeout(coverageTipTimerRef.current);
          coverageTipTimerRef.current = window.setTimeout(() => {
            setCoverageTip(null);
            coverageTipTimerRef.current = null;
          }, 2600);
        }
      }
      if (
        mode === "ideal_girlfriend" &&
        !isIdealGirlfriendProfileReady({
          description: idealDescription,
          personality_tags: idealTags,
          personality_text: idealPersonalityText,
        })
      ) {
        setMessagesByMode((prev) => ({
          ...prev,
          [mode]: [
            ...prev[mode],
            { role: "assistant", content: "请先完善理想对象档案（描述 + 性格）后再开始对话。" },
          ],
        }));
        return;
      }

      setLoading(true);

      try {
        const history = [...messagesByMode[mode], userMsg].map((m) => ({
          role: m.role,
          content: m.content,
        }));

        let system = MODE_SYSTEM_PROMPTS[mode];
        if (mode === "companion") {
          system = buildCompanionSystemPrompt({
            archiveComplete,
            coveredKeys: coveredKeysRef.current,
          });
        } else if (mode === "ideal_girlfriend") {
          system = buildIdealGirlfriendSystemPrompt({
            description: idealDescription,
            personalityTags: idealTags,
            personalityText: idealPersonalityText,
            gender: user?.gender,
          });
        } else if (mode === "plan" && planTasks.length) {
          const done = planTasks.filter((t) => t.status === "done").length;
          const lines = planTasks
            .map((t) => `${t.status === "done" ? "✓" : "○"} ${t.title}`)
            .join("\n");
          system = `${MODE_SYSTEM_PROMPTS.plan}\n\n【任务进度 ${done}/${planTasks.length}】\n${lines}`;
        }

        const res = await fetch(apiPath("/api/llm/chat"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            system,
            messages: history,
          }),
        });

        if (!res.ok || !res.body) throw new Error("请求失败");

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let assistantText = "";
        setMessagesByMode((prev) => ({
          ...prev,
          [mode]: [...prev[mode], { role: "assistant", content: "" }],
        }));

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split("\n");
          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            const data = line.slice(6).trim();
            if (data === "[DONE]") continue;
            try {
              const parsed = JSON.parse(data);
              if (parsed.content) {
                assistantText += parsed.content;
                setMessagesByMode((prev) => {
                  const copy = [...prev[mode]];
                  copy[copy.length - 1] = { role: "assistant", content: assistantText };
                  return { ...prev, [mode]: copy };
                });
              }
            } catch {
              /* skip */
            }
          }
        }
      } catch {
        setMessagesByMode((prev) => ({
          ...prev,
          [mode]: [
            ...prev[mode],
            { role: "assistant", content: "抱歉，我暂时无法回复，请稍后再试。" },
          ],
        }));
      } finally {
        setLoading(false);
      }
    },
    [
      aiMode,
      loading,
      messagesByMode,
      archiveComplete,
      idealDescription,
      idealTags,
      idealPersonalityText,
      planTasks,
      user?.gender,
    ],
  );

  const sendListeningTurn = useCallback(
    async (text: string) => {
      if (!text.trim() || listenBusy || !listening) return;
      setListenBusy(true);
      setLiveCaption("");
      const modeForPrompt: AITabMode =
        listening === "companion" ? "companion" : aiMode === "archive" ? "archive" : "companion";
      const userMsg: Message = { role: "user", content: text };
      const nextLog = [...listenLog, userMsg];
      const nextCovered = inferCoveredFromMessages(nextLog);
      const oldSet = new Set(coveredKeysRef.current);
      const newly = nextCovered.find((k) => !oldSet.has(k));
      coveredKeysRef.current = nextCovered;
      if (newly) {
        setCoverageTip(`对你的「${archiveTopicLabel(newly)}」了解增加了`);
        if (coverageTipTimerRef.current != null) window.clearTimeout(coverageTipTimerRef.current);
        coverageTipTimerRef.current = window.setTimeout(() => {
          setCoverageTip(null);
          coverageTipTimerRef.current = null;
        }, 2600);
      }
      setListenLog((prev) => [...prev, userMsg, { role: "assistant", content: "" }]);
      try {
        const history = [...listenLog, userMsg].map((m) => ({ role: m.role, content: m.content }));
        const res = await fetch(apiPath("/api/llm/chat"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            system:
              listening === "listening"
                ? buildListeningReflectionPrompt({
                    archiveComplete,
                    coveredKeys: coveredKeysRef.current,
                  })
                : modeForPrompt === "companion"
                  ? buildCompanionSystemPrompt({
                      archiveComplete,
                      coveredKeys: coveredKeysRef.current,
                    })
                  : MODE_SYSTEM_PROMPTS[modeForPrompt],
            messages: history,
          }),
        });
        if (!res.ok || !res.body) throw new Error("fail");
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let assistantText = "";
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const chunk = decoder.decode(value, { stream: true });
          for (const line of chunk.split("\n")) {
            if (!line.startsWith("data: ")) continue;
            const data = line.slice(6).trim();
            if (!data || data === "[DONE]") continue;
            try {
              const parsed = JSON.parse(data);
              if (parsed.content) {
                assistantText += parsed.content;
                setListenLog((prev) => {
                  const copy = [...prev];
                  copy[copy.length - 1] = { role: "assistant", content: assistantText };
                  return copy;
                });
              }
            } catch {
              /* skip */
            }
          }
        }
        // Mirror into main transcript for companion/archive continuity
        setMessagesByMode((prev) => ({
          ...prev,
          [modeForPrompt]: [
            ...prev[modeForPrompt],
            userMsg,
            { role: "assistant", content: assistantText || "我在。" },
          ],
        }));
      } catch {
        setListenLog((prev) => [
          ...prev.slice(0, -1),
          { role: "assistant", content: "这一轮没听清，可以再说一次。" },
        ]);
      } finally {
        setListenBusy(false);
      }
    },
    [listenBusy, listening, aiMode, listenLog],
  );

  if (authLoading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0E0B1A]">
        <Loader2 className="h-6 w-6 animate-spin text-[#F5C9A8]" />
      </div>
    );
  }

  const growthPlan = Array.isArray(user.profile?.growth_plan)
    ? (user.profile!.growth_plan as string[])
    : Array.isArray(user.profile?.growthPlan)
      ? (user.profile!.growthPlan as string[])
      : [];

  const idealCopy = idealPartnerCopy(user.gender);

  const headerTitle =
    aiMode === "archive"
      ? "完善档案"
      : aiMode === "plan"
        ? "提升计划"
        : aiMode === "ideal_girlfriend"
          ? idealCopy.pageTitle
          : "AI 陪伴";

  return (
    <div className="flex h-screen flex-col bg-gradient-to-b from-[#0E0B1A] to-[#1A1430]">
      <header className="relative z-10 flex items-center justify-between gap-3 px-5 pt-12 pb-3">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-full bg-gradient-to-br from-[#F5C9A8] to-[#9B7FE8] flex items-center justify-center">
            <Sparkles className="h-4 w-4 text-[#0E0B1A]" />
          </div>
          <div>
            <h1 className="text-base font-medium text-[#F2EDE5]">{headerTitle}</h1>
            <p className="text-[11px] text-[#9C95A8]">
              {aiMode === "plan" ? PLAN_PAGE_TITLE : "文字 + 语音随时聊"}
            </p>
          </div>
        </div>
        {aiMode !== "plan" && (
          <button
            type="button"
            onClick={() => {
              setListenLog([]);
              setListening("companion");
            }}
            className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs text-[#F2EDE5]"
          >
            <Phone className="h-3.5 w-3.5" />
            通话
          </button>
        )}
      </header>

      {/* Mode switcher */}
      <div className="px-5 pb-3">
        <div className="flex rounded-full bg-white/5 p-1">
          {AI_TAB_MODES.map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setAiMode(mode)}
              className={`flex-1 rounded-full py-2 text-xs font-medium transition ${
                aiMode === mode ? "bg-[#F5C9A8] text-[#0E0B1A]" : "text-[#9C95A8]"
              }`}
            >
              {aiTabLabel(mode, user.gender)}
            </button>
          ))}
        </div>
      </div>

      {aiMode === "plan" && (
        <div className="mx-5 mb-2 rounded-2xl bg-white/5 px-4 py-3">
          <p className="text-sm font-medium text-[#F2EDE5]">{PLAN_PAGE_TITLE}</p>
          <p className="mt-1 text-[11px] text-[#9C95A8]">
            发现方向 → 确认计划 → 安排任务并跟进。不会改匹配状态。
          </p>
          {growthPlan.length > 0 && (
            <ul className="mt-2 space-y-1">
              {growthPlan.slice(0, 5).map((item, i) => (
                <li key={i} className="text-xs text-[#F2EDE5]">{`${i + 1}. ${item}`}</li>
              ))}
            </ul>
          )}
          {!planConfirmed && (
            <button
              type="button"
              onClick={() => {
                const tasks: LocalPlanTask[] = [
                  { id: "t1", title: "今天完成一次 15 分钟形象或表达练习", status: "pending" },
                  { id: "t2", title: "写一段想改进的沟通场景并复盘", status: "pending" },
                  { id: "t3", title: "安排一次轻量社交/约会节奏练习", status: "pending" },
                ];
                setPlanTasks(tasks);
                setPlanConfirmed(true);
                setMessagesByMode((prev) => ({
                  ...prev,
                  plan: [
                    ...prev.plan,
                    {
                      role: "assistant",
                      content: `好，计划已确认，我为你安排了 ${tasks.length} 项练习任务。先从第一项开始打卡吧。`,
                    },
                  ],
                }));
              }}
              className="mt-3 w-full rounded-xl bg-[#F5C9A8] py-2 text-xs font-semibold text-[#0E0B1A]"
            >
              确认提升计划
            </button>
          )}
          {planConfirmed && planTasks.length > 0 && (
            <ul className="mt-3 space-y-2">
              <li className="text-[11px] text-[#9C95A8]">
                进度 {planTasks.filter((t) => t.status === "done").length}/{planTasks.length}
              </li>
              {planTasks.map((task) => (
                <li key={task.id}>
                  <button
                    type="button"
                    className="text-left text-xs text-[#F2EDE5]"
                    onClick={() =>
                      setPlanTasks((prev) =>
                        prev.map((t) =>
                          t.id === task.id
                            ? { ...t, status: t.status === "done" ? "pending" : "done" }
                            : t,
                        ),
                      )
                    }
                  >
                    {task.status === "done" ? "✓" : "○"} {task.title}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {aiMode === "ideal_girlfriend" && (
        <div className="mx-5 mb-2 rounded-2xl bg-white/5 px-4 py-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-medium text-[#F2EDE5]">{idealCopy.pageTitle}</p>
              <p className="mt-1 text-[11px] text-[#9C95A8]">
                先创建理想对象档案，再互动。不做匹配打分。
              </p>
            </div>
            {!idealEditing && (
              <button
                type="button"
                className="text-[11px] text-[#F5C9A8]"
                onClick={() => setIdealEditing(true)}
              >
                编辑
              </button>
            )}
          </div>
          {idealEditing ? (
            <div className="mt-3 space-y-2">
              <textarea
                value={idealDescription}
                onChange={(e) => setIdealDescription(e.target.value)}
                rows={3}
                placeholder="外貌、气质、价值观…"
                className="w-full rounded-xl bg-white/5 px-3 py-2 text-sm text-[#F2EDE5]"
              />
              <div className="flex flex-wrap gap-1.5">
                {IDEAL_GF_PERSONALITY_TAGS.map((tag) => {
                  const on = idealTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() =>
                        setIdealTags((prev) =>
                          on ? prev.filter((t) => t !== tag) : [...prev, tag].slice(0, 12),
                        )
                      }
                      className={`rounded-full px-2.5 py-1 text-[11px] ${
                        on ? "bg-[#F5C9A8] text-[#0E0B1A]" : "bg-white/10 text-[#9C95A8]"
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
              <input
                value={idealPersonalityText}
                onChange={(e) => setIdealPersonalityText(e.target.value)}
                placeholder="性格补充…"
                className="w-full rounded-xl bg-white/5 px-3 py-2 text-sm text-[#F2EDE5]"
              />
              <button
                type="button"
                onClick={() => {
                  const profile: LocalIdealProfile = {
                    description: idealDescription.trim(),
                    personality_tags: idealTags,
                    personality_text: idealPersonalityText.trim(),
                  };
                  if (!isIdealGirlfriendProfileReady(profile)) return;
                  setIdealEditing(false);
                  setMessagesByMode((prev) => ({
                    ...prev,
                    ideal_girlfriend: [
                      {
                        role: "assistant",
                        content: "我是按你描述塑造的理想伴侣。想先聊聊今天的心情，还是做一次沟通演练？",
                      },
                    ],
                  }));
                }}
                className="w-full rounded-xl bg-[#F5C9A8] py-2 text-xs font-semibold text-[#0E0B1A]"
              >
                保存并开始互动
              </button>
            </div>
          ) : (
            <p className="mt-2 line-clamp-2 text-xs text-[#F2EDE5]">{idealDescription}</p>
          )}
        </div>
      )}

      <div ref={scrollRef} className="flex-1 overflow-y-auto px-5 pb-4">
        <div className="flex flex-col gap-4">
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
            >
              {msg.role === "assistant" && (
                <div className="mr-2 mt-1 h-7 w-7 shrink-0 rounded-full bg-gradient-to-br from-[#F5C9A8] to-[#9B7FE8] flex items-center justify-center">
                  <Sparkles className="h-3.5 w-3.5 text-[#0E0B1A]" />
                </div>
              )}
              <div
                className={`max-w-[75%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  msg.role === "user"
                    ? "bg-[#F5C9A8] text-[#0E0B1A]"
                    : "bg-white/[0.06] text-[#F2EDE5] backdrop-blur-md"
                }`}
              >
                {msg.content}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex justify-start">
              <div className="rounded-2xl bg-white/[0.06] px-4 py-3">
                <Loader2 className="h-4 w-4 animate-spin text-[#F5C9A8]" />
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="relative z-10 px-5 pb-28 pt-3">
        <div className="flex items-end gap-3">
          <button
            onClick={() => setTextDialogOpen(true)}
            className="flex h-10 flex-1 items-center gap-2 rounded-full bg-white/[0.06] px-4 text-sm text-[#9C95A8]"
          >
            <MessageCircle className="h-4 w-4" />
            {aiMode === "archive" ? "说说真实想法…" : "输入消息..."}
          </button>
          {aiMode === "companion" && (
            <button
              type="button"
              onClick={() => {
                setListenLog([]);
                setListening("listening");
              }}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-[#F2EDE5]"
              aria-label="倾听记录"
            >
              <AudioWaveform className="h-4 w-4" />
            </button>
          )}
          {aiMode !== "plan" && (
            <VoiceInput
              variant="compact"
              className="shrink-0"
              onTranscript={(text) => void sendMessage(text)}
              onError={(err) => console.error("Voice error:", err)}
            />
          )}
        </div>
      </div>

      {coverageTip && !listening && (
        <div className="pointer-events-none absolute left-5 right-5 bottom-28 z-40">
          <div className="rounded-2xl bg-[#F5C9A8] px-4 py-3 text-sm font-semibold text-[#0E0B1A] shadow-lg">
            ✧ {coverageTip}
          </div>
        </div>
      )}

      <TextInputDialog
        open={textDialogOpen}
        onOpenChange={setTextDialogOpen}
        onSubmit={(text) => void sendMessage(text)}
      />

      {/* Listening / companion voice overlay */}
      {listening && (
        <div className="absolute inset-0 z-50 flex flex-col bg-[#0E0B1A]/95">
          <div className="flex items-center justify-between px-5 pt-12 pb-4">
            <button
              type="button"
              onClick={() => setListening(null)}
              className="rounded-full bg-white/10 p-2 text-[#F2EDE5]"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="text-center">
              <p className="text-sm font-medium text-[#F2EDE5]">
                {listening === "listening" ? "倾听记录" : "陪聊模式"}
              </p>
              <p className="text-[11px] text-[#9C95A8]">说完后点「我说完了」继续，不会退出</p>
            </div>
            <div className="w-9" />
          </div>
          <div className="flex-1 overflow-y-auto px-5 space-y-3">
            {listenLog.map((m, i) => (
              <div
                key={i}
                className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${
                    m.role === "user" ? "bg-[#F5C9A8] text-[#0E0B1A]" : "bg-white/10 text-[#F2EDE5]"
                  }`}
                >
                  {m.content || "…"}
                </div>
              </div>
            ))}
          </div>
          {(liveCaption || coverageTip) && (
            <div className="px-5 pb-2 space-y-2">
              {liveCaption ? (
                <div className="rounded-2xl border border-[#F5C9A8]/35 bg-[#F5C9A8]/10 px-4 py-3">
                  <p className="text-[11px] font-semibold text-[#F5C9A8] mb-1">你正在说</p>
                  <p className="text-sm text-[#F2EDE5] leading-relaxed">{liveCaption}</p>
                </div>
              ) : null}
              {coverageTip ? (
                <div className="rounded-2xl bg-[#F5C9A8] px-4 py-3 text-sm font-semibold text-[#0E0B1A]">
                  ✧ {coverageTip}
                </div>
              ) : null}
            </div>
          )}
          <div className="px-5 pb-10 pt-4 flex flex-col items-center gap-4">
            <VoiceInput
              variant="compact"
              finishSignal={voiceFinishSignal}
              onTranscript={(text) => void sendListeningTurn(text)}
              onInterimTranscript={(text) => setLiveCaption(text || "正在聆听…")}
              onBeforeStart={() => setLiveCaption("正在聆听…")}
              onStatusChange={(s) => {
                voiceRecordingRef.current = s === "recording";
              }}
              onError={(err) => console.error(err)}
            />
            <button
              type="button"
              disabled={listenBusy}
              onClick={() => {
                if (voiceRecordingRef.current) {
                  setVoiceFinishSignal((n) => n + 1);
                  return;
                }
                const pending = liveCaption.trim();
                if (pending && pending !== "正在聆听…") {
                  void sendListeningTurn(pending);
                }
              }}
              className="w-full max-w-xs rounded-2xl bg-[#F5C9A8] py-3 text-sm font-semibold text-[#0E0B1A] disabled:opacity-40"
            >
              我说完了
            </button>
            <p className="text-[11px] text-[#9C95A8] text-center">
              点「我说完了」结束本轮发言；AI 会总结并反馈，会话保持打开直到点关闭
            </p>
            {listenBusy && <Loader2 className="h-5 w-5 animate-spin text-[#F5C9A8]" />}
          </div>
        </div>
      )}

      <BottomNav />
    </div>
  );
}
