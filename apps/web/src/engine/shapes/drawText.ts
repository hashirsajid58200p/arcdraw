import type { FontFamily, TextAlign, TextElement, VerticalAlign } from "@unamed/shared";
import { resolveThemeColor } from "../themeColors";

export function getCanvasFontFamily(family: FontFamily): string {
  switch (family) {
    case "hand":
      return '"Virgil", "Caveat", cursive';
    case "mono":
      return '"JetBrains Mono", ui-monospace, monospace';
    case "sans":
    default:
      return '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif';
  }
}

export function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  if (!text) return [""];
  const paragraphs = text.split("\n");
  if (maxWidth <= 0) return paragraphs;

  const lines: string[] = [];
  for (const para of paragraphs) {
    if (!para) {
      lines.push("");
      continue;
    }
    const words = para.split(" ");
    let current = "";
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width <= maxWidth) {
        current = test;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

let cachedMeasureCtx: CanvasRenderingContext2D | null = null;

function getMeasureContext(): CanvasRenderingContext2D | null {
  if (typeof document === "undefined") return null;
  if (!cachedMeasureCtx) {
    const c = document.createElement("canvas");
    cachedMeasureCtx = c.getContext("2d");
  }
  return cachedMeasureCtx;
}

/**
 * Measures exact pixel width and height of multiline text using Canvas2D metrics,
 * preventing right-edge clipping compared to static character-width multipliers.
 */
export function measureTextBounds(
  text: string,
  fontSize: number,
  fontFamily: FontFamily,
  lineHeight = 1.35,
): { width: number; height: number } {
  const lines = (text || "").split("\n");
  const lineH = fontSize * lineHeight;
  const ctx = getMeasureContext();

  let maxLineW = 0;
  if (ctx) {
    ctx.font = `500 ${fontSize}px ${getCanvasFontFamily(fontFamily)}`;
    for (const line of lines) {
      const m = ctx.measureText(line).width;
      if (m > maxLineW) maxLineW = m;
    }
  } else {
    for (const line of lines) {
      const est = line.length * fontSize * 0.68;
      if (est > maxLineW) maxLineW = est;
    }
  }

  return {
    width: Math.max(48, Math.ceil(maxLineW) + 12),
    height: Math.max(Math.ceil(lineH), Math.ceil(lines.length * lineH) + 4),
  };
}

export function drawWrappedTextBlock(
  ctx: CanvasRenderingContext2D,
  options: {
    text: string;
    width: number;
    height: number;
    fontSize: number;
    fontFamily: FontFamily;
    textAlign: TextAlign;
    verticalAlign: VerticalAlign;
    lineHeight?: number;
    color: string;
    padding?: number;
    autoResize?: boolean;
  },
) {
  const padding = options.padding ?? 8;
  const lineHeightPx = options.fontSize * (options.lineHeight ?? 1.35);

  ctx.save();
  ctx.font = `500 ${options.fontSize}px ${getCanvasFontFamily(options.fontFamily)}`;
  ctx.fillStyle = options.color;
  ctx.textBaseline = "top";
  ctx.textAlign = options.textAlign;

  const maxLineWidth = options.autoResize ? Infinity : Math.max(20, options.width - padding * 2);
  const lines = wrapTextLines(ctx, options.text, maxLineWidth);
  const blockHeight = lines.length * lineHeightPx;

  let startY = padding;
  if (options.verticalAlign === "middle") {
    startY = Math.max(padding, (options.height - blockHeight) / 2);
  } else if (options.verticalAlign === "bottom") {
    startY = Math.max(padding, options.height - padding - blockHeight);
  }

  let drawX = padding;
  if (options.textAlign === "center") {
    drawX = options.width / 2;
  } else if (options.textAlign === "right") {
    drawX = options.width - padding;
  }

  lines.forEach((line, idx) => {
    ctx.fillText(line, drawX, startY + idx * lineHeightPx);
  });

  ctx.restore();
}

export function drawTextElement(
  ctx: CanvasRenderingContext2D,
  el: TextElement,
  theme: "light" | "dark",
) {
  const color = resolveThemeColor(el.strokeColor, theme);
  drawWrappedTextBlock(ctx, {
    text: el.text,
    width: Math.abs(el.width),
    height: Math.abs(el.height),
    fontSize: el.fontSize,
    fontFamily: el.fontFamily,
    textAlign: el.textAlign,
    verticalAlign: el.verticalAlign,
    lineHeight: el.lineHeight,
    color,
    padding: el.containerId ? 10 : 2,
    autoResize: el.autoResize && !el.containerId,
  });
}
