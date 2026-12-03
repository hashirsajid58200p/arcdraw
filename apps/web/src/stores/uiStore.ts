import { create } from "zustand";
import { BRAND } from "@unamed/shared";

export type AppTheme = "light" | "dark";

export function applyThemeToDocument(theme: AppTheme) {
  if (typeof document !== "undefined") {
    const root = document.documentElement;
    root.classList.add("theme-switching");
    root.classList.toggle("dark", theme === "dark");
    root.setAttribute("data-theme", theme);
    root.style.colorScheme = theme;
    void root.offsetHeight;
    root.classList.remove("theme-switching");
  }
}

export function readStoredTheme(): AppTheme {
  if (typeof window === "undefined") return BRAND.defaultTheme;
  try {
    const raw = window.localStorage.getItem(BRAND.themeStorageKey);
    if (raw === "dark" || raw === "light") return raw;
  } catch {
    // Ignore storage restriction
  }
  return BRAND.defaultTheme;
}

interface UiStoreState {
  theme: AppTheme;
  commandPaletteOpen: boolean;
  aiDrawerOpen: boolean;
  minimapOpen: boolean;
  setTheme: (theme: AppTheme) => void;
  hydrateTheme: () => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setAiDrawerOpen: (open: boolean) => void;
  setMinimapOpen: (open: boolean) => void;
}

export const useUiStore = create<UiStoreState>((set) => ({
  theme: BRAND.defaultTheme,
  commandPaletteOpen: false,
  aiDrawerOpen: false,
  minimapOpen: false,
  setTheme: (theme) => {
    applyThemeToDocument(theme);
    try {
      window.localStorage.setItem(BRAND.themeStorageKey, theme);
    } catch {
      // Ignore storage restriction
    }
    set({ theme });
  },
  hydrateTheme: () => {
    const next = readStoredTheme();
    applyThemeToDocument(next);
    set({ theme: next });
  },
  setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),
  setAiDrawerOpen: (aiDrawerOpen) => set({ aiDrawerOpen }),
  setMinimapOpen: (minimapOpen) => set({ minimapOpen }),
}));
