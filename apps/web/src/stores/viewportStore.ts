import { create } from "zustand";
import type { ViewportState } from "@unamed/shared";

interface ViewportStoreState extends ViewportState {
  setViewport: (next: Partial<ViewportState>) => void;
  resetViewport: () => void;
}

export const useViewportStore = create<ViewportStoreState>((set) => ({
  scrollX: 0,
  scrollY: 0,
  zoom: 1,
  setViewport: (next) => set((state) => ({ ...state, ...next })),
  resetViewport: () => set({ scrollX: 0, scrollY: 0, zoom: 1 }),
}));
