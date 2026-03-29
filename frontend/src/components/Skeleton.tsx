type Props = {
  className?: string;
};

export function Skeleton({ className = "" }: Props) {
  return <div className={`animate-pulse rounded-2xl bg-slate-200/70 ${className}`} />;
}
