import type { StickyElement } from "@unamed/shared";
import { resolveThemeColor } from "../themeColors";
import { traceRoundedRect } from "./common";
import { drawWrappedTextBlock } from "./drawText";

export function getStickyVoteBadgeLocalBounds(el: StickyElement): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  const w = Math.abs(el.width);
  const h = Math.abs(el.height);
  const voteCount = el.votes?.length ?? 0;
  const pillW = voteCount > 9 ? 46 : 38;
  const pillH = 20;
  return {
    x: w - pillW - 8,
    y: h - pillH - 8,
    width: pillW,
    height: pillH,
  };
}

export function drawStickyNote(
  ctx: CanvasRenderingContext2D,
  el: StickyElement,
  theme: "light" | "dark",
  opts: { hideText?: boolean; showVotePill?: boolean } = {},
) {
  const w = Math.abs(el.width);
  const h = Math.abs(el.height);
  if (w < 4 || h < 4) return;

  const fold = Math.min(18, w * 0.16, h * 0.16);
  const fill =
    el.backgroundColor && el.backgroundColor !== "transparent"
      ? resolveThemeColor(el.backgroundColor, theme)
      : theme === "dark"
        ? "#78350F"
        : "#FEF3C7";
  const border =
    el.strokeColor && el.strokeColor !== "#09090B"
      ? resolveThemeColor(el.strokeColor, theme)
      : theme === "dark"
        ? "#B45309"
        : "#F59E0B";
  const textColor = theme === "dark" ? "#FEF3C7" : "#18181B";

  ctx.save();
  ctx.shadowColor = theme === "dark" ? "rgba(0,0,0,0.45)" : "rgba(0,0,0,0.08)";
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 6;

  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w - fold, 0);
  ctx.lineTo(w, fold);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();

  ctx.fillStyle = fill;
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.strokeStyle = border;
  ctx.lineWidth = 1;
  ctx.stroke();

  // Folded corner triangle
  ctx.beginPath();
  ctx.moveTo(w - fold, 0);
  ctx.lineTo(w - fold, fold);
  ctx.lineTo(w, fold);
  ctx.closePath();
  ctx.fillStyle = theme === "dark" ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.06)";
  ctx.fill();
  ctx.restore();

  if (el.text && !opts.hideText) {
    drawWrappedTextBlock(ctx, {
      text: el.text,
      width: w,
      height: h,
      fontSize: el.fontSize,
      fontFamily: el.fontFamily,
      textAlign: el.textAlign,
      verticalAlign: el.verticalAlign,
      color: textColor,
      padding: 14,
      autoResize: false,
    });
  }

  // Dot voting pill (bottom-right): shown cleanly when voted or when hovered/selected
  const votes = el.votes?.length ?? 0;
  if (w >= 96 && h >= 72 && (votes > 0 || opts.showVotePill)) {
    const b = getStickyVoteBadgeLocalBounds(el);
    ctx.save();
    traceRoundedRect(ctx, b.x, b.y, b.width, b.height, 999);
    ctx.fillStyle =
      votes > 0
        ? theme === "dark"
          ? "#F5A623"
          : "#EB9B16"
        : theme === "dark"
          ? "rgba(255,255,255,0.12)"
          : "rgba(9,9,11,0.06)";
    ctx.fill();

    ctx.fillStyle =
      votes > 0 ? "#09090B" : theme === "dark" ? "rgba(255,255,255,0.72)" : "#52525B";
    ctx.font = '600 10px "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(votes > 0 ? `+${votes}` : "+1", b.x + b.width / 2, b.y + b.height / 2 + 0.5);
    ctx.restore();
  }
}
