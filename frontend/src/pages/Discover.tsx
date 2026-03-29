import { useNavigate } from "react-router-dom";
import { useAppStore } from "../store/app";

function IconSparkle() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="white" stroke="none">
      <path d="M12 2l2.09 6.26L20 10l-5.91 1.74L12 18l-2.09-6.26L4 10l5.91-1.74z" />
    </svg>
  );
}

const COACH_TIPS = [
  {
    icon: "💬",
    title: "完成 AI 对话档案",
    desc: "告诉 Harmonix AI 你的经历和目标，获得专属建议",
    action: "开始对话",
    route: "/welcome",
  },
  {
    icon: "🔍",
    title: "查看为你精选的合拍对象",
    desc: "AI 基于你的特质，找到最契合的候选人",
    action: "去看看",
    route: "/matches",
  },
  {
    icon: "✅",
    title: "完善真实性认证",
    desc: "上传认证资料，让对方更信任你",
    action: "去认证",
    route: "/verify",
  },
];

export function DiscoverPage() {
  const navigate = useNavigate();
  const userId = useAppStore((s) => s.currentUserId);

  return (
    <div className="pb-6">
      {/* Hero card */}
      <div
        className="mx-4 mt-5 rounded-3xl px-5 py-6 flex flex-col gap-3"
        style={{
          background: "linear-gradient(135deg, #C4786B 0%, #8B3A3A 100%)",
          boxShadow: "0 8px 32px rgba(139,58,58,0.30)",
        }}
      >
        <div
          className="flex items-center justify-center rounded-full self-start"
          style={{ width: "48px", height: "48px", background: "rgba(255,255,255,0.18)" }}
        >
          <IconSparkle />
        </div>
        <div>
          <p className="text-white text-xl font-bold leading-tight">你好，我是 Harmonix AI</p>
          <p className="text-white/70 text-sm mt-1 leading-relaxed">
            我会陪你梳理自己，找到真正契合的另一半
          </p>
        </div>
        <button
          type="button"
      onClick={() => navigate("/welcome")}
        className="self-start mt-1 px-5 py-2.5 rounded-full text-sm font-semibold transition active:scale-95"
          style={{ background: "white", color: "#8B3A3A" }}
        >
          继续对话 →
        </button>
      </div>

      {/* Checklist / coach tips */}
      <div className="px-4 mt-5 space-y-3">
        <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">
          接下来可以做
        </p>
        {COACH_TIPS.map((tip) => (
          <button
            key={tip.title}
            type="button"
            onClick={() => navigate(tip.route)}
            className="w-full flex items-center gap-4 bg-white px-4 py-4 rounded-2xl text-left transition active:scale-[0.99]"
            style={{ boxShadow: "0 2px 12px rgba(15,23,42,0.07)" }}
          >
            <span className="text-2xl shrink-0">{tip.icon}</span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-slate-800">{tip.title}</p>
              <p className="text-xs text-slate-400 mt-0.5 leading-snug">{tip.desc}</p>
            </div>
            <span
              className="shrink-0 text-xs font-semibold px-3 py-1.5 rounded-full"
              style={{ background: "#F4F6FA", color: "#8B3A3A" }}
            >
              {tip.action}
            </span>
          </button>
        ))}
      </div>

      {/* User ID debug pill (demo only) */}
      <div className="px-4 mt-5">
        <p className="text-center text-xs text-slate-300">当前演示用户 #{userId}</p>
      </div>
    </div>
  );
}
