type Props = {
  label: string;
  value: number;
};

export function TraitProgressBar({ label, value }: Props) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div className="flex flex-col gap-1 min-w-0">
      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] truncate" style={{ color: "var(--color-text-tertiary)" }}>
        {label}
      </p>
      <div className="h-1 w-full rounded-full overflow-hidden" style={{ background: "var(--color-bg-muted)" }}>
        <div
          className="h-full rounded-full"
          style={{ width: `${pct}%`, background: "var(--color-primary)" }}
        />
      </div>
    </div>
  );
}
