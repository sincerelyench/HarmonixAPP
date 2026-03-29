type Props = {
  label: string;
  /** 0–1 */
  value: number;
};

export function TraitProgressBar({ label, value }: Props) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div className="flex flex-col gap-1 min-w-0">
      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400 truncate">
        {label}
      </p>
      <div className="h-1 w-full rounded-full bg-slate-200 overflow-hidden">
        <div
          className="h-full rounded-full"
          style={{ width: `${pct}%`, background: "#8B3A3A" }}
        />
      </div>
    </div>
  );
}
