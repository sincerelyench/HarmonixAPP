type Props = {
  children: React.ReactNode;
  className?: string;
};

/** Small all-caps tracking label, e.g. "DAILY SELECTION" */
export function SectionLabel({ children, className = "" }: Props) {
  return (
    <p
      className={`text-[10px] font-semibold uppercase tracking-[0.18em] ${className}`}
      style={{ color: "#C4786B" }}
    >
      {children}
    </p>
  );
}
