type Props = {
  label: string;
  value: string;
};

/** Pill-style tag used in profile interest row */
export function TraitBadge({ label, value }: Props) {
  return (
    <div
      className="rounded-full px-3.5 py-2 flex flex-col gap-0.5"
      style={{ background: "#F4F6FA" }}
    >
      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 leading-none">
        {label}
      </p>
      <p className="text-sm font-medium text-slate-800 leading-snug">{value}</p>
    </div>
  );
}
