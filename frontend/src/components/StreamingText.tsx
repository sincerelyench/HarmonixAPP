import { useEffect, useState } from "react";

type Props = {
  source?: EventSource | null;
};

export function StreamingText({ source }: Props) {
  const [text, setText] = useState("");

  useEffect(() => {
    if (!source) return;

    const onMessage = (event: MessageEvent<string>) => {
      if (event.data === "[DONE]") return;
      setText((prev) => `${prev}${event.data}`);
    };
    source.addEventListener("message", onMessage as EventListener);
    return () => {
      source.removeEventListener("message", onMessage as EventListener);
    };
  }, [source]);

  return <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{text || "..."}</p>;
}
