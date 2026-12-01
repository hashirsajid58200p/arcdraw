import { getStroke } from "perfect-freehand";
import type { FreedrawElement } from "@unamed/shared";
import { resolveThemeColor } from "../themeColors";

function getSvgPathFromStroke(stroke: number[][]): string {
  if (stroke.length === 0) return "";
  const d: (string | number)[] = [];
  let prev = stroke[0]!;
  d.push("M", prev[0]!, prev[1]!, "Q");

  for (let i = 1; i < stroke.length; i += 1) {
    const curr = stroke[i]!;
    const mx = (prev[0]! + curr[0]!) / 2;
    const my = (prev[1]! + curr[1]!) / 2;
    d.push(prev[0]!, prev[1]!, mx, my);
    prev = curr;
  }

  d.push("Z");
  return d.join(" ");
}

export function drawFreedraw(
  ctx: CanvasRenderingContext2D,
  el: FreedrawElement,
  theme: "light" | "dark",
) {
  if (el.points.length === 0) return;
  const strokeColor = resolveThemeColor(el.strokeColor, theme);

  if (el.points.length === 1) {
    const p = el.points[0]!;
    ctx.save();
    ctx.fillStyle = strokeColor;
    ctx.beginPath();
    ctx.arc(p[0], p[1], Math.max(1, el.strokeWidth * 0.75), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  const inputPoints = el.points.map((pt, idx) => [
    pt[0],
    pt[1],
    el.pressures[idx] ?? 0.5,
  ]);

  const outline = getStroke(inputPoints, {
    size: Math.max(2, el.strokeWidth * 2.2),
    thinning: el.simulatePressure ? 0.55 : 0.2,
    smoothing: 0.5,
    streamline: 0.45,
    simulatePressure: el.simulatePressure,
    start: { taper: 0, cap: true },
    end: { taper: 0, cap: true },
  });

  const pathData = getSvgPathFromStroke(outline);
  if (!pathData) return;

  ctx.save();
  ctx.fillStyle = strokeColor;
  ctx.fill(new Path2D(pathData));
  ctx.restore();
}
