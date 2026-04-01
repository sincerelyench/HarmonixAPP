import { create } from "zustand";

type AppState = {
  currentUserId: number;
  token: string | null;
  selectedMatchId: number | null;
  customUserInput: string;
  // hasHeartbeat: true when the current user has an active heartbeat match.
  // Drives the AI / 合拍 / 心动 mutually-exclusive tab logic.
  hasHeartbeat: boolean;
  setCurrentUserId: (id: number) => void;
  setToken: (token: string | null) => void;
  setCustomUserInput: (value: string) => void;
  setSelectedMatchId: (id: number | null) => void;
  setHasHeartbeat: (value: boolean) => void;
};

export const useAppStore = create<AppState>((set) => ({
  currentUserId: 101,
  token: null,
  selectedMatchId: null,
  customUserInput: "",
  hasHeartbeat: false,
  setCurrentUserId: (id) => set({ currentUserId: id, hasHeartbeat: false }),
  setToken: (token) => set({ token }),
  setCustomUserInput: (value) => set({ customUserInput: value }),
  setSelectedMatchId: (id) => set({ selectedMatchId: id }),
  setHasHeartbeat: (value) => set({ hasHeartbeat: value }),
}));
