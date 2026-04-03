import { useState } from "react";
import type { MatchItem } from "../api/match";
import { AvatarPlaceholder } from "./AvatarPlaceholder";
import { FeedbackModal } from "./FeedbackModal";

function IconHeart({ filled = false }: { filled?: boolean }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill={filled ? "#FF3B5C" : "none"} stroke={filled ? "#FF3B5C" : "white"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
    </svg>
  );
}

function IconX() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

function IconPin() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
      <circle cx="12" cy="10" r="3" />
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
  const locs = ["上海", "北京", "广州", "深圳", "杭州"];
  return locs[id % locs.length];
}

type Props = {
  item: MatchItem;
  onSelect?: () => void;
  onLike?: () => void;
  onPass?: () => void;
  onConfirm?: () => void;
  confirmPending?: boolean;
};

export function MatchCard({ item, onSelect, onLike, onPass, onConfirm, confirmPending = false }: Props) {
  const name = candidateName(item.candidate_user_id);
  const age = candidateAge(item.candidate_user_id);
  const location = candidateLocation(item.candidate_user_id);
  const pct = Math.round(item.score * 100);

  const [showFeedback, setShowFeedback] = useState(false);
  const [imageError, setImageError] = useState(false);

  return (
    <div className="w-full">
      {/* Main Card - Tinder Style */}
      <div
        className="relative overflow-hidden cursor-pointer"
        style={{
          borderRadius: "var(--radius-xl)",
          boxShadow: "var(--shadow-md)",
          background: "var(--color-bg-card)",
        }}
        onClick={onSelect}
      >
        {/* Image Area - 70% of card */}
        <div
          className="relative w-full"
          style={{ height: "400px" }}
        >
          {/* Avatar as placeholder image */}
          {!imageError ? (
            <div
              className="w-full h-full flex items-center justify-center"
              style={{
                background: "linear-gradient(180deg, #a8a8a8 0%, #e8e8e8 50%, #d4d4d4 100%)",
              }}
            >
              <AvatarPlaceholder name={`${name} ${item.candidate_user_id}`} size={160} />
            </div>
          ) : (
            <div
              className="w-full h-full flex items-center justify-center"
              style={{ background: "linear-gradient(180deg, #f0f0f0, #e0e0e0)" }}
            >
              <AvatarPlaceholder name={`${name} ${item.candidate_user_id}`} size={140} />
            </div>
          )}

          {/* Gradient Overlay */}
          <div
            className="absolute inset-x-0 bottom-0"
            style={{
              height: "50%",
              background: "linear-gradient(to top, rgba(0,0,0,0.7) 0%, rgba(0,0,0,0.2) 40%, transparent 100%)",
            }}
          />

          {/* Info Overlay */}
          <div className="absolute bottom-0 left-0 right-0 px-5 pb-5">
            <div className="flex items-end justify-between">
              <div className="flex-1 min-w-0">
                <h2 className="text-[28px] font-bold text-white leading-tight">
                  {name}, <span className="font-medium">{age}</span>
                </h2>
                <div className="flex items-center gap-1 mt-1">
                  <IconPin />
                  <span className="text-sm text-white/80">{location}</span>
                </div>
              </div>
              
              {/* Match Score Badge */}
              <div
                className="shrink-0 px-3 py-1.5 rounded-full"
                style={{ background: "rgba(255,255,255,0.25)", backdropFilter: "blur(8px)" }}
              >
                <span className="text-sm font-bold text-white">{pct}%</span>
              </div>
            </div>
          </div>
        </div>

        {/* AI Insight - Minimal inline badge */}
        {item.ai_reason_text && (
          <div 
            className="px-4 py-3 border-t"
            style={{ borderColor: "var(--color-border-light)", background: "var(--color-bg-page)" }}
          >
            <div className="flex items-center gap-2">
              <div
                className="w-6 h-6 rounded-full flex items-center justify-center"
                style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-dark))" }}
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="white">
                  <path d="M12 2l2.09 6.26L20 10l-5.91 1.74L12 18l-2.09-6.26L4 10l5.91-1.74z" />
                </svg>
              </div>
              <p className="text-sm text-gray-600 truncate flex-1">
                {item.ai_reason_text.length > 60 
                  ? item.ai_reason_text.slice(0, 60) + "..." 
                  : item.ai_reason_text}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Action Buttons - Tinder style */}
      <div className="flex items-center justify-center gap-6 mt-4">
        {/* Pass Button */}
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onPass?.(); }}
          className="flex items-center justify-center transition active:scale-95"
          style={{
            width: "64px",
            height: "64px",
            borderRadius: "50%",
            background: "white",
            boxShadow: "var(--shadow-md)",
            border: "2px solid var(--color-border)",
          }}
        >
          <IconX />
        </button>

        {/* Super Like Button */}
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onLike?.(); }}
          className="flex items-center justify-center transition active:scale-95"
          style={{
            width: "56px",
            height: "56px",
            borderRadius: "50%",
            background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-dark))",
            boxShadow: "var(--shadow-lg)",
          }}
        >
          <IconHeart filled />
        </button>

        {/* Confirm Button (optional) */}
        {onConfirm && (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onConfirm(); }}
            disabled={confirmPending}
            className="flex items-center justify-center transition active:scale-95 disabled:opacity-50"
            style={{
              width: "48px",
              height: "48px",
              borderRadius: "50%",
              background: "var(--color-bg-page)",
              boxShadow: "var(--shadow-sm)",
              border: "1px solid var(--color-border)",
            }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--color-text-secondary)" strokeWidth="2">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </button>
        )}
      </div>

      {/* Feedback button */}
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); setShowFeedback(true); }}
        className="w-full mt-3 py-2 text-xs font-medium text-gray-400 transition hover:text-gray-500"
      >
        不太合适？
      </button>

      {/* Feedback modal */}
      {showFeedback && (
        <FeedbackModal
          matchId={item.id}
          onClose={() => setShowFeedback(false)}
          onSubmitted={() => setShowFeedback(false)}
        />
      )}
    </div>
  );
}