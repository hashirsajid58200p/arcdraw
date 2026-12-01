/**
 * Centralized brand configuration for the application.
 * Renaming the product across UI, metadata, storage keys, and API responses
 * only requires updating this single file.
 */
export const BRAND = {
  name: "Arcdraw",
  slug: "arcdraw",
  tagline: "Collaborative whiteboard & visual workspace built for speed.",
  description:
    "Infinite canvas, hand-drawn diagrams, real-time multiplayer, and AI-assisted visual workflows.",
  url: "https://arcdraw.app",
  storagePrefix: "arcdraw",
  themeStorageKey: "arcdraw_theme",
  defaultTheme: "light" as "light" | "dark",
  accentColor: "#EB9B16",
  accentHoverColor: "#D48806",
  accentForegroundColor: "#09090B",
  accentTextLight: "#B45309",
  inkColor: "#09090B",
  parchmentColor: "#F6F1E4",
  avatarPalette: ["#D97706", "#0D9488", "#EA580C", "#4F46E5", "#059669", "#9333EA"] as const,
  supportEmail: "hello@arcdraw.app",
  sceneVersion: 1,
} as const;

/** Maps legacy clashing cobalt fallback colors into Arcdraw's curated studio palette. */
export function harmonizeAvatarColor(color?: string | null): string {
  if (!color || color.toUpperCase() === "#2563EB") {
    return BRAND.avatarPalette[0];
  }
  return color;
}

export type BrandConfig = typeof BRAND;
