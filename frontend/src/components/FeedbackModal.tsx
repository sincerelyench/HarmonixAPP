import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { submitMatchFeedback } from "../api/match";
import { useToastStore } from "../store/toast";

const PRESET_TAGS = [
  "价值观不合",
  "生活方式差异大",
  "距离太远",
  "年龄差太大",
  "个性不合",
  "沟通方式不同",
  "发展方向不一致",
  "直觉不对",
];

type Props = {
  matchId: number;
  onClose: () => void;
  onSubmitted: () => void;
};

export function FeedbackModal({ matchId, onClose, onSubmitted }: Props) {
  const pushToast = useToastStore((s) => s.push);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [text, setText] = useState("");

  const mutation = useMutation({
    mutationFn: () =>
      submitMatchFeedback(
        matchId,
        text.trim() || null,
        selectedTags.length > 0 ? selectedTags : null
      ),
    onSuccess: () => {
      pushToast("success", "感谢反馈，我们会持续改进匹配质量");
      onSubmitted();
    },
    onError: (err) => pushToast("error", (err as Error).message),
  });

  function toggleTag(tag: string) {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center"
      style={{ background: "rgba(0,0,0,0.45)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="w-full bg-white rounded-t-3xl px-5 pt-5 pb-8"
        style={{ maxHeight: "85vh", overflowY: "auto" }}
      >
        {/* Handle bar */}
        <div className="flex justify-center mb-4">
          <div className="w-10 h-1 rounded-full bg-slate-200" />
        </div>

        <h2 className="text-base font-bold text-slate-900 mb-1">
          不太合适？告诉我们原因
        </h2>
        <p className="text-xs text-slate-400 mb-4">
          你的反馈帮助 AI 更精准地为你匹配
        </p>

        {/* Preset tags */}
        <div className="flex flex-wrap gap-2 mb-4">
          {PRESET_TAGS.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => toggleTag(tag)}
              className="px-3 py-1.5 rounded-full text-xs font-semibold transition active:scale-95"
              style={{
                background: selectedTags.includes(tag) ? "#8B3A3A" : "#F4F6FA",
                color: selectedTags.includes(tag) ? "white" : "#475569",
              }}
            >
              {tag}
            </button>
          ))}
        </div>

        {/* Free text */}
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="还有什么想说的？（可选）"
          rows={3}
          className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm text-slate-800 resize-none focus:outline-none focus:border-rose-300 mb-4"
          style={{ background: "#fafafa" }}
        />

        {/* Buttons */}
        <div className="flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-3 rounded-2xl text-sm font-semibold text-slate-500 transition active:scale-[0.98]"
            style={{ background: "#F4F6FA" }}
          >
            取消
          </button>
          <button
            type="button"
            disabled={mutation.isPending || (selectedTags.length === 0 && !text.trim())}
            onClick={() => mutation.mutate()}
            className="flex-1 py-3 rounded-2xl text-sm font-semibold text-white disabled:opacity-50 transition active:scale-[0.98]"
            style={{ background: "#8B3A3A" }}
          >
            {mutation.isPending ? "提交中..." : "提交反馈"}
          </button>
        </div>
      </div>
    </div>
  );
}
