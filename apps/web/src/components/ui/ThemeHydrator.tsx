"use client";

import { useEffect } from "react";
import { BRAND } from "@unamed/shared";
import { applyThemeToDocument, useUiStore, type AppTheme } from "@/stores/uiStore";

/** Synchronizes persisted theme across client hydration and browser tabs without flicker. */
export function ThemeHydrator() {
  const hydrateTheme = useUiStore((s) => s.hydrateTheme);

  useEffect(() => {
    hydrateTheme();
    const onStorage = (e: StorageEvent) => {
      if (e.key === BRAND.themeStorageKey && (e.newValue === "light" || e.newValue === "dark")) {
        const next = e.newValue as AppTheme;
        applyThemeToDocument(next);
        useUiStore.setState({ theme: next });
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [hydrateTheme]);

  return null;
}
