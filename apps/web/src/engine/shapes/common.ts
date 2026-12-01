import type { Drawable, OpSet } from "roughjs/bin/core";
import type { StrokeStyle } from "@unamed/shared";

export function getStrokeDash(style: StrokeStyle, strokeWidth: number): number[] {
  if (style === "dashed") return [Math.max(8, strokeWidth * 4), Math.max(6, strokeWidth * 2.5)];
  if (style === "dotted") return [Math.max(1.5, strokeWidth), Math.max(4, strokeWidth * 2.5)];
  return [];
}

function replayOpSet(ctx: CanvasRenderingContext2D, opset: OpSet) {
  ctx.beginPath();
  for (const op of opset.ops) {
    const d = op.data;
    switch (op.op) {
      case "move":
        ctx.moveTo(d[0]!, d[1]!);
        break;
      case "lineTo":
        ctx.lineTo(d[0]!, d[1]!);
        break;
      case "bcurveTo":
        ctx.bezierCurveTo(d[0]!, d[1]!, d[2]!, d[3]!, d[4]!, d[5]!);
        break;
    }
  }
}

export function drawRoughDrawable(ctx: CanvasRenderingContext2D, drawable: Drawable | Drawable[]) {
  const list = Array.isArray(drawable) ? drawable : [drawable];
  for (const item of list) {
    const opts = item.options;
    for (const set of item.sets) {
      ctx.save();
      if (set.type === "fillPath") {
        replayOpSet(ctx, set);
        ctx.fillStyle = opts.fill ?? "transparent";
        ctx.fill("nonzero");
      } else if (set.type === "fillSketch") {
        replayOpSet(ctx, set);
        ctx.strokeStyle = opts.fill ?? "transparent";
        ctx.lineWidth = opts.fillWeight ?? 1;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.stroke();
      } else if (set.type === "path") {
        replayOpSet(ctx, set);
        ctx.strokeStyle = opts.stroke ?? "#09090B";
        ctx.lineWidth = opts.strokeWidth ?? 2;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        if (opts.strokeLineDash) {
          ctx.setLineDash(opts.strokeLineDash);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
  }
}

export function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  const r = Math.min(radius, Math.abs(width) / 2, Math.abs(height) / 2);
  ctx.beginPath();
  if (r <= 0) {
    ctx.rect(x, y, width, height);
    return;
  }
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
