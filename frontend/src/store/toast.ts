import { create } from "zustand";

export type ToastType = "success" | "error" | "info";

export type ToastItem = {
  id: number;
  type: ToastType;
  message: string;
};

type ToastState = {
  items: ToastItem[];
  push: (type: ToastType, message: string) => void;
  remove: (id: number) => void;
};

export const useToastStore = create<ToastState>((set, get) => ({
  items: [],
  push: (type, message) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    set({ items: [...get().items, { id, type, message }] });
    // Errors stay longer so mic/permission failures are not missed.
    const ttl = type === "error" ? 4200 : 2800;
    window.setTimeout(() => {
      get().remove(id);
    }, ttl);
  },
  remove: (id) => set({ items: get().items.filter((item) => item.id !== id) })
}));
