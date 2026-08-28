import { useState } from "react";
import type { MatchItem } from "../api/match";
import { AvatarPlaceholder } from "./AvatarPlaceholder";
import { FeedbackModal } from "./FeedbackModal";
import { matchStatusLabel, scoreKeyLabel } from "../utils/displayLabels";

function displayName(item: MatchItem) {
  return item.profile?.nickname || `用户 ${item.candidate_user_id}`;
}

function metaLine(item: MatchItem) {
  const bits: string[] = [];
  if (item.profile?.age) bits.push(`${item.profile.age}岁`);
  if (item.profile?.occupation) bits.push(item.profile.occupation);
  if (item.profile?.location) bits.push(item.profile.location);
  if (item.profile?.distance_label) bits.push(item.profile.distance_label);
  return bits.join(" · ");
}

type Props = {
  item: MatchItem;
  index?: number;
  perActionPrice?: number;
  hasCoverage?: boolean;
  onSelect?: () => void;
  onLike?: () => void;
  onPass?: () => void;
  onConfirm?: () => void;
  onUnlockPhoto?: () => void;
  confirmPending?: boolean;
};

export function MatchCard({
  item,
  index = 0,
  perActionPrice = 10,
  hasCoverage = false,
  onSelect,
  onPass,
  onConfirm,
  onUnlockPhoto,
  confirmPending = false,
}: Props) {
  const name = displayName(item);
  const meta = metaLine(item);
  const pct = Math.round(item.score * 100);
  const unlocked = Boolean(item.photo_unlocked || hasCoverage);
  const photoUrl = unlocked ? item.profile?.photo_url : null;
  const [showFeedback, setShowFeedback] = useState(false);

  return (
    <div className="w-full px-4 mb-4">
      <div
        className="overflow-hidden"
        style={{
          borderRadius: "var(--radius-xl)",
          boxShadow: "var(--shadow-md)",
          background: "var(--color-bg-card)",
        }}
      >
        <div className="p-4" onClick={onSelect}>
          <div className="flex items-start gap-3">
            <div className="relative shrink-0" style={{ width: 52, height: 52 }}>
              {photoUrl ? (
                <img
                  src={photoUrl}
                  alt=""
                  className="w-full h-full object-cover"
                  style={{ borderRadius: "50%" }}
                />
              ) : (
                <div
                  className="w-full h-full flex items-center justify-center relative overflow-hidden"
                  style={{
                    borderRadius: "50%",
                    background: "linear-gradient(180deg, #d0d0d0, #ececec)",
                    filter: unlocked ? undefined : "none",
                  }}
                >
                  <AvatarPlaceholder name={`${name} ${item.candidate_user_id}`} size={52} />
                  {!unlocked && (
                    <div
                      className="absolute inset-0 flex items-center justify-center text-[10px] font-semibold text-white"
                      style={{ background: "rgba(0,0,0,0.45)", borderRadius: "50%" }}
                    >
                      锁
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-baseline gap-2">
                <h3 className="text-base font-semibold truncate" style={{ color: "var(--color-text-primary)" }}>
                  {name}
                </h3>
                {item.profile?.verification_status === "verified" && (
                  <span className="text-[10px]" style={{ color: "var(--color-primary)" }}>已认证</span>
                )}
                <span className="ml-auto text-[10px]" style={{ color: "var(--color-text-tertiary)" }}>
                  {matchStatusLabel(item.status)}
                </span>
              </div>
              {meta ? (
                <p className="text-xs mt-0.5" style={{ color: "var(--color-text-tertiary)" }}>{meta}</p>
              ) : null}
              <p className="text-sm font-semibold mt-1" style={{ color: "var(--color-primary)" }}>
                匹配 {pct}% · 意向顺位第 {index + 1} 位
              </p>
            </div>
          </div>

          {item.ai_reason_text ? (
            <p className="text-sm mt-3 line-clamp-3" style={{ color: "var(--color-text-secondary)" }}>
              {item.ai_reason_text}
            </p>
          ) : null}

          {item.profile?.matched_preferences && item.profile.matched_preferences.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-3">
              {item.profile.matched_preferences.slice(0, 4).map((tag) => (
                <span
                  key={tag}
                  className="text-[11px] px-2 py-0.5 rounded-full"
                  style={{ background: "var(--color-bg-muted)", color: "var(--color-text-secondary)" }}
                >
                  {tag}
                </span>
              ))}
            </div>
          )}

          {item.score_breakdown && Object.keys(item.score_breakdown).length > 0 && (
            <div className="flex flex-wrap gap-2 mt-3 text-[10px]" style={{ color: "var(--color-text-tertiary)" }}>
              {Object.entries(item.score_breakdown).slice(0, 4).map(([k, v]) => (
                <span key={k}>{scoreKeyLabel(k)} {Math.round(v * 100)}%</span>
              ))}
            </div>
          )}
        </div>

        <div className="px-4 pb-4 space-y-2">
          {!unlocked && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onUnlockPhoto?.();
              }}
              className="w-full py-2.5 text-sm font-medium rounded-xl"
              style={{
                border: "1px solid var(--color-primary)",
                color: "var(--color-primary)",
                background: "transparent",
              }}
            >
              申请看照片 · ¥{perActionPrice}（演示支付）
            </button>
          )}
          <button
            type="button"
            disabled={confirmPending}
            onClick={(e) => {
              e.stopPropagation();
              onConfirm?.();
            }}
            className="w-full py-2.5 text-sm font-semibold rounded-xl text-white disabled:opacity-50"
            style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-dark))" }}
          >
            {confirmPending ? "处理中..." : "确认感兴趣"}
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setShowFeedback(true);
              onPass?.();
            }}
            className="w-full py-2 text-xs font-medium"
            style={{ color: "var(--color-text-secondary)" }}
          >
            不合适 / 告诉助手
          </button>
        </div>
      </div>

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
