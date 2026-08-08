import { useToastStore } from "../store/toast";

export function ToastHost() {
  const items = useToastStore((s) => s.items);

  // absolute (not fixed): must sit inside the phone shell so toasts appear
  // where the user is looking — fixed viewport toasts often look like "no reaction".
  return (
    <div className="pointer-events-none absolute left-1/2 top-3 z-[60] w-[min(340px,88%)] -translate-x-1/2 space-y-2">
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
