import type { MatchItem } from "../api/match";
import { AvatarPlaceholder } from "./AvatarPlaceholder";

function IconSparkle() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none">
      <path d="M12 2l2.09 6.26L20 10l-5.91 1.74L12 18l-2.09-6.26L4 10l5.91-1.74z" />
    </svg>
  );
}

function IconHeart() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="white" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
    </svg>
  );
}

function IconPin() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  );
}

function IconShield() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2l9 4v6c0 5-3.8 9.7-9 11C6.8 21.7 3 17 3 12V6l9-4z" />
      <polyline points="9 12 11 14 15 10" />
    </svg>
  );
}

function candidateName(id: number) {
  const names = ["晓雨", "俊杰", "思琪", "浩然", "雨涵", "子轩", "梦婷", "嘉辉", "诗涵", "宇航"];
  return names[id % names.length];
}

function candidateAge(id: number) {
  return 25 + (id % 12);
}

function candidateLocation(id: number) {
  const locs = ["上海, 中国", "北京, 中国", "广州, 中国", "深圳, 中国", "杭州, 中国"];
  return locs[id % locs.length];
}

function HighlightedReason({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <p className="text-sm leading-relaxed text-slate-700">
      {parts.map((part, i) =>
        part.startsWith("**") && part.endsWith("**") ? (
          <strong key={i} style={{ color: "#8B3A3A", fontWeight: 600 }}>
            {part.slice(2, -2)}
          </strong>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </p>
  );
}

type Props = {
  item: MatchItem;
  onSelect?: () => void;
  onLike?: () => void;
  onConfirm?: () => void;
  confirmPending?: boolean;
};

export function MatchCard({ item, onSelect, onLike, onConfirm, confirmPending = false }: Props) {
  const name = candidateName(item.candidate_user_id);
  const age = candidateAge(item.candidate_user_id);
  const location = candidateLocation(item.candidate_user_id);
  const pct = Math.round(item.score * 100);
  const reason = item.ai_reason_text ?? "检测到高度契合。";
  const tagKeys = item.score_breakdown ? Object.keys(item.score_breakdown).slice(0, 2) : ["compatibility", "values"];

  return (
    <div className="space-y-3">
      {/* Photo card */}
      <div className="relative overflow-hidden" style={{ borderRadius: "20px" }}>
        <div
          className="w-full flex items-center justify-center"
          style={{
            height: "340px",
            background: "linear-gradient(160deg, #d4c5c5 0%, #8B3A3A 60%, #3d1a1a 100%)",
          }}
        >
          <AvatarPlaceholder name={`${name} ${item.candidate_user_id}`} size={120} />
        </div>

        {/* Top badge */}
        <div className="absolute top-3 left-3 flex gap-2">
          <span
            className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold text-white"
            style={{ background: "rgba(0,0,0,0.50)", backdropFilter: "blur(6px)" }}
          >
            <IconShield /> 已认证
          </span>
        </div>

        {/* Bottom overlay */}
        <div
          className="absolute bottom-0 left-0 right-0 px-4 pb-4 pt-10"
          style={{ background: "linear-gradient(to top, rgba(0,0,0,0.68) 0%, transparent 100%)" }}
        >
          <div className="flex items-end justify-between">
            <div>
              <p className="text-[26px] font-bold text-white leading-tight">
                {name}, {age}
              </p>
              <p className="flex items-center gap-1 text-sm text-white/80 mt-0.5">
                <IconPin />
                {location}
              </p>
            </div>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onLike?.(); }}
              className="flex items-center justify-center rounded-full transition active:scale-95"
              style={{
                width: "48px",
                height: "48px",
                background: "#8B3A3A",
                boxShadow: "0 4px 12px rgba(139,58,58,0.45)",
              }}
            >
              <IconHeart />
            </button>
          </div>
        </div>
      </div>

      {/* AI Insight card */}
      <button
        type="button"
        onClick={onSelect}
        className="w-full text-left bg-white p-4 transition-transform active:scale-[0.99]"
        style={{ borderRadius: "20px", boxShadow: "0 2px 12px rgba(15,23,42,0.07)" }}
      >
        <div className="flex items-center gap-3 mb-3">
          <div
            className="flex items-center justify-center rounded-full text-white shrink-0"
            style={{ width: "40px", height: "40px", background: "linear-gradient(135deg, #C4786B, #8B3A3A)" }}
          >
            <IconSparkle />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-800">Harmonix AI 洞察</p>
            <p className="text-xs font-semibold" style={{ color: "#C4786B" }}>
              {pct}% 价值观契合
            </p>
          </div>
        </div>

        <HighlightedReason text={reason} />

        <div className="flex flex-wrap gap-2 mt-3">
          {tagKeys.map((key) => (
            <span
              key={key}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold text-slate-500"
              style={{ background: "#F4F6FA" }}
            >
              {key.toUpperCase().replace(/_/g, " ")}
            </span>
          ))}
        </div>

        {onConfirm && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onConfirm();
            }}
            disabled={confirmPending}
            className="mt-3 w-full rounded-xl px-3 py-2 text-xs font-semibold text-white disabled:opacity-60"
            style={{ background: "#8B3A3A" }}
          >
            {confirmPending ? "确认中..." : "快速确认感兴趣"}
          </button>
        )}
      </button>
    </div>
  );
}
