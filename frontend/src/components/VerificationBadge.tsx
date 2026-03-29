type Props = {
  type: string;
  status: string;
  onUpload?: () => void;
  uploading?: boolean;
};

// Map doc_type to display label + icon letter
function docMeta(type: string): { label: string; subtitle: string; icon: string } {
  const map: Record<string, { label: string; subtitle: string; icon: string }> = {
    photo: { label: "照片", subtitle: "真人照片", icon: "📷" },
    degree: { label: "学历", subtitle: "学历证明", icon: "🎓" },
    salary: { label: "收入", subtitle: "收入信息", icon: "💳" },
    video: { label: "视频", subtitle: "视频认证", icon: "🎬" },
    id_card: { label: "身份", subtitle: "证件信息", icon: "🪪" }
  };
  return map[type.toLowerCase()] ?? { label: type, subtitle: type.toUpperCase(), icon: "📄" };
}

export function VerificationBadge({ type, status, onUpload, uploading }: Props) {
  const { label, subtitle, icon } = docMeta(type);
  const isVerified = status === "approved";
  const isRejected = status === "rejected";

  return (
    <div
      className="bg-white p-5 rounded-2xl flex flex-col items-center text-center"
      style={{ boxShadow: "0 2px 12px rgba(15,23,42,0.07)" }}
    >
      {/* Icon circle */}
      <div
        className="flex items-center justify-center rounded-full text-2xl mb-3"
        style={{
          width: "56px",
          height: "56px",
          background: isVerified ? "#EFF6FF" : isRejected ? "#FEF2F2" : "#F4F6FA",
        }}
      >
        {icon}
      </div>

      {/* Label */}
      <p className="text-sm font-semibold text-slate-800">{label}</p>
      <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400 mt-0.5">{subtitle}</p>

      {/* Status / Action */}
      <div className="mt-3">
        {isVerified && (
          <div className="flex items-center gap-1.5 text-sm font-semibold" style={{ color: "#16a34a" }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
            已认证
          </div>
        )}
        {isRejected && (
          <p className="text-sm font-semibold text-red-500">未通过</p>
        )}
        {!isVerified && !isRejected && (
          <button
            type="button"
            onClick={onUpload}
            disabled={uploading}
            className="px-5 py-1.5 rounded-full text-sm font-semibold transition disabled:opacity-50"
            style={{ border: "1.5px solid #8B3A3A", color: "#8B3A3A", background: "white" }}
          >
            {uploading ? "上传中..." : "立即认证"}
          </button>
        )}
      </div>
    </div>
  );
}
