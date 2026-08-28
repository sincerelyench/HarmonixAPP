import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { getReceivedInterests, requestVerification } from "../api/match";
import type { ReceivedInterestItem } from "../api/match";
import { AvatarPlaceholder } from "../components/AvatarPlaceholder";
import { useAppStore } from "../store/app";

// Shows matches where the other party confirmed interest (iOS「收到的心动」parity).

function IconVerify() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#8B3A3A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2l9 4v6c0 5-3.8 9.7-9 11C6.8 21.7 3 17 3 12V6l9-4z" />
      <polyline points="9 12 11 14 15 10" />
    </svg>
  );
}

function ReceivedCard({
  item,
  onRequestVerify,
  onOpenDecision,
}: {
  item: ReceivedInterestItem;
  onRequestVerify: (matchId: number) => void;
  onOpenDecision: (matchId: number) => void;
}) {
  const name = item.profile?.nickname || `用户 ${item.requester_user_id}`;
  const age = item.profile?.age;
  const pct = item.score != null ? Math.round(item.score * 100) : null;

  return (
    <div
      className="bg-white rounded-2xl p-4 flex items-start gap-4"
      style={{ boxShadow: "0 2px 12px rgba(15,23,42,0.07)" }}
    >
      <div className="shrink-0 rounded-full overflow-hidden" style={{ width: "52px", height: "52px" }}>
        {item.profile?.photo_url ? (
          <img src={item.profile.photo_url} alt="" className="w-full h-full object-cover" />
        ) : (
          <AvatarPlaceholder name={`${name} ${item.requester_user_id}`} size={52} />
        )}
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2 mb-0.5">
          <p className="text-sm font-semibold text-slate-800 truncate">
            {name}{age != null ? `, ${age}` : ""}
          </p>
          {pct != null && (
            <span
              className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full"
              style={{ background: "#fff5f5", color: "#8B3A3A", border: "1px solid #fca5a5" }}
            >
              {pct}% 合拍
            </span>
          )}
        </div>

        <p className="text-xs text-slate-500 leading-snug line-clamp-2">
          {item.ai_reason_text ?? "对方已确认感兴趣。"}
        </p>

        <div className="flex items-center gap-2 mt-2 flex-wrap">
          <span
            className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
            style={{ background: "#f0fdf4", color: "#16a34a", border: "1px solid #bbf7d0" }}
          >
            对方已心动
          </span>

          {item.wait_deadline && (
            <span
              className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
              style={{ background: "#fef2f2", color: "#dc2626", border: "1px solid #fca5a5" }}
            >
              {new Date(item.wait_deadline).toLocaleDateString("zh-CN")} 截止
            </span>
          )}

          <button
            type="button"
            onClick={() => onOpenDecision(item.match_id)}
            className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
            style={{ background: "#fff5f5", color: "#8B3A3A", border: "1px solid #fca5a5" }}
          >
            查看决策
          </button>

          <button
            type="button"
            onClick={() => onRequestVerify(item.match_id)}
            className="flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full transition active:scale-95"
            style={{ background: "#fff5f5", color: "#8B3A3A", border: "1px solid #fca5a5" }}
          >
            <IconVerify />
            请求验证资料
          </button>
        </div>
      </div>
    </div>
  );
}

export function ReceivedInterestsPage({ embedded = false }: { embedded?: boolean }) {
  const navigate = useNavigate();
  const userId = useAppStore((s) => s.currentUserId);
  const setSelectedMatch = useAppStore((s) => s.setSelectedMatchId);
  const result = useQuery({
    queryKey: ["received-interests", userId],
    queryFn: () => getReceivedInterests(),
  });

  const received: ReceivedInterestItem[] = result.data?.received ?? [];

  if (result.isLoading) {
    return (
      <div className={`${embedded ? "" : "px-4 pt-5"} space-y-3 animate-pulse`}>
        <div className="h-5 w-32 bg-slate-200 rounded" />
        {[1, 2].map((i) => (
          <div key={i} className="h-24 w-full bg-slate-100 rounded-2xl" />
        ))}
      </div>
    );
  }

  return (
    <div className={`${embedded ? "" : "px-4 pt-5 pb-6"} space-y-4`}>
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">
          收到的心动
        </p>
        <h2 className="text-xl font-bold text-slate-900 mt-1">
          {received.length > 0 ? `${received.length} 人对你心动` : "暂无收到的心动"}
        </h2>
      </div>

      {result.isError && (
        <div className="p-4 text-sm text-red-600 rounded-2xl bg-red-50">
          {(result.error as Error).message}
        </div>
      )}

      {received.length === 0 && !result.isError && (
        <div
          className="p-6 text-center rounded-2xl bg-white"
          style={{ boxShadow: "0 2px 12px rgba(15,23,42,0.07)" }}
        >
          <p className="text-slate-400 text-sm">
            当对方先确认感兴趣后，会显示在这里。
          </p>
        </div>
      )}

      <div className="space-y-3">
        {received.map((item) => (
          <ReceivedCard
            key={item.match_id}
            item={item}
            onOpenDecision={(matchId) => {
              setSelectedMatch(matchId);
              navigate(`/decision/${matchId}`);
            }}
            onRequestVerify={async (matchId) => {
              try {
                const resp = await requestVerification(matchId);
                alert(resp.message || "已向对方发送认证提醒");
              } catch (err) {
                alert(err instanceof Error ? err.message : "发送失败，请稍后重试");
              }
            }}
          />
        ))}
      </div>
    </div>
  );
}
