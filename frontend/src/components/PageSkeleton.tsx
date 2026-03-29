import { Skeleton } from "./Skeleton";

type Props = {
  rows?: number;
};

export function PageSkeleton({ rows = 4 }: Props) {
  return (
    <section className="space-y-4">
      <Skeleton className="h-7 w-40" />
      <Skeleton className="h-24 w-full rounded-3xl" />
      {Array.from({ length: rows }).map((_, idx) => (
        <Skeleton key={idx} className="h-16 w-full rounded-3xl" />
      ))}
    </section>
  );
}
