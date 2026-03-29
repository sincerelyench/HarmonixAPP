type Props = {
  role: "user" | "assistant";
  text: string;
  timestamp?: string;
  avatarName?: string;
};

export function ChatBubble({ role, text, timestamp, avatarName }: Props) {
  const mine = role === "user";
  const initial = (avatarName ?? (mine ? "我" : "AI"))[0]?.toUpperCase();

  return (
    <div className={`flex items-end gap-2.5 ${mine ? "flex-row-reverse" : "flex-row"}`}>
      {/* Avatar */}
      {!mine && (
        <div
          className="flex-shrink-0 flex items-center justify-center rounded-full text-xs font-semibold text-white"
          style={{
            width: "32px",
            height: "32px",
            background: "linear-gradient(135deg, #C4786B, #8B3A3A)",
            alignSelf: "flex-end",
          }}
        >
          {initial}
        </div>
      )}

      {/* Bubble */}
      <div className={`flex flex-col gap-1 max-w-[75%] ${mine ? "items-end" : "items-start"}`}>
        <div
          className="px-4 py-3 text-sm leading-relaxed"
          style={{
            borderRadius: mine ? "18px 18px 4px 18px" : "18px 18px 18px 4px",
            background: mine ? "#8B3A3A" : "#ECEEF2",
            color: mine ? "white" : "#1e293b",
          }}
        >
          {text}
        </div>
        {timestamp && (
          <p className="text-[10px] text-slate-400 px-1">{timestamp}</p>
        )}
      </div>
    </div>
  );
}
