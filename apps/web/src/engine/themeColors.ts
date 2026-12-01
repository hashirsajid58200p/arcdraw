/**
 * Smart theme color mapping (Excalidraw-inspired):
 * Preserves semantic hues while inverting near-black inks and softening
 * high-brightness fills when switching between Light and Dark canvas modes.
 */

const LIGHT_TO_DARK_EXACT: Record<string, string> = {
  "#09090b": "#fafafa",
  "#000000": "#ffffff",
  "#18181b": "#f4f4f5",
  "#3f3f46": "#e4e4e7",
  "#52525b": "#cbd5e1",
  "#71717a": "#a1a1aa",
  "#ffffff": "#18181b",
  "#fafafa": "#18181b",
  "#f4f4f5": "#27272a",
  "#eff6ff": "#1e3a8a",
  "#ecfdf5": "#064e3b",
  "#fef3c7": "#78350f",
  "#fef2f2": "#7f1d1d",
  "#f5f3ff": "#4c1d95",
};

function parseHex(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace(/^#/, "");
  if (clean.length === 3) {
    const r = parseInt(clean[0]! + clean[0]!, 16);
    const g = parseInt(clean[1]! + clean[1]!, 16);
    const b = parseInt(clean[2]! + clean[2]!, 16);
    return Number.isNaN(r) ? null : [r, g, b];
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return Number.isNaN(r) ? null : [r, g, b];
  }
  return null;
}

export function resolveThemeColor(color: string, theme: "light" | "dark"): string {
  if (!color || color === "transparent" || theme === "light") {
    return color;
  }

  const lower = color.toLowerCase();
  if (LIGHT_TO_DARK_EXACT[lower]) {
    return LIGHT_TO_DARK_EXACT[lower]!;
  }

  const rgb = parseHex(lower);
  if (!rgb) return color;

  const [r, g, b] = rgb;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

  // Invert very dark colors so strokes remain crisp on dark canvas
  if (luminance < 0.2) {
    return `rgb(${255 - r}, ${255 - g}, ${255 - b})`;
  }
  // Tone down overly bright pastel fills on dark backgrounds
  if (luminance > 0.88) {
    return `rgb(${Math.round(r * 0.24)}, ${Math.round(g * 0.24)}, ${Math.round(b * 0.24)})`;
  }

  return color;
}
