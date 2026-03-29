import { useToastStore } from "../store/toast";

export function ToastHost() {
  const items = useToastStore((s) => s.items);

  return (
    <div className="pointer-events-none fixed left-1/2 top-4 z-50 w-[min(360px,92vw)] -translate-x-1/2 space-y-2">
      {items.map((item) => {
        const color =
          item.type === "success"
            ? "bg-emerald-600"
            : item.type === "error"
              ? "bg-red-600"
              : "bg-slate-800";
        return (
          <div key={item.id} className={`rounded-2xl px-4 py-3 text-sm text-white shadow-lg ${color}`}>
            {item.message}
          </div>
        );
      })}
    </div>
  );
}
