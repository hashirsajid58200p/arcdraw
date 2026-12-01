import type { FrameElement } from "@unamed/shared";
import { traceRoundedRect } from "./common";

export function drawFrameElement(
  ctx: CanvasRenderingContext2D,
  el: FrameElement,
  theme: "light" | "dark",
) {
  const w = Math.abs(el.width);
  const h = Math.abs(el.height);
  if (w < 4 || h < 4) return;

  const borderColor = theme === "dark" ? "#52525B" : "#A1A1AA";
  const labelBg = theme === "dark" ? "#000000" : "#FFFFFF";
  const labelText = theme === "dark" ? "#FAFAFA" : "#18181B";

  ctx.save();
  traceRoundedRect(ctx, 0, 0, w, h, 8);
  ctx.fillStyle = theme === "dark" ? "rgba(0, 0, 0, 0.45)" : "rgba(255, 255, 255, 0.65)";
  ctx.fill();
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 4]);
  ctx.stroke();

  // Frame title pill above top-left corner
  const label = el.name || "Frame";
  ctx.font = '600 11px "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif';
  const textWidth = ctx.measureText(label).width;
  const pillW = textWidth + 16;
  const pillH = 22;

  ctx.setLineDash([]);
  traceRoundedRect(ctx, 0, -pillH - 6, pillW, pillH, 6);
  ctx.fillStyle = labelBg;
  ctx.fill();
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = labelText;
  ctx.textBaseline = "middle";
  ctx.fillText(label, 8, -pillH / 2 - 5.5);
  ctx.restore();
}
