import type { ArrowElement, Arrowhead, LineElement, Point } from "@unamed/shared";
import { buildRoughOptions, shapeCache } from "../shapeCache";
import { resolveThemeColor } from "../themeColors";
import { drawRoughDrawable, getStrokeDash, traceRoundedRect } from "./common";
import { getCanvasFontFamily } from "./drawText";

type LinearElement = LineElement | ArrowElement;

export function computeElbowPoints(points: Point[]): Point[] {
  if (points.length !== 2) return points;
  const [start, end] = points as [Point, Point];
  const dx = end[0] - start[0];
  const dy = end[1] - start[1];

  if (Math.abs(dx) >= Math.abs(dy)) {
    const midX = start[0] + dx / 2;
    return [start, [midX, start[1]], [midX, end[1]], end];
  }
  const midY = start[1] + dy / 2;
  return [start, [start[0], midY], [end[0], midY], end];
}

/** Returns local midpoint coordinates relative to (el.x, el.y) for arrow label placement. */
export function getArrowMidpoint(el: LinearElement): Point {
  const isElbowed = el.type === "arrow" && (el.routing === "elbowed" || el.elbowed);
  const isCurved = el.type === "arrow" && el.routing === "curved";
  const pts = isElbowed ? computeElbowPoints(el.points) : el.points;

  if (pts.length === 0) return [0, 0];
  if (pts.length === 1) return pts[0]!;

  if (isCurved && pts.length === 2) {
    const [p0, p1] = pts as [Point, Point];
    const cx = (p0[0] + p1[0]) / 2;
    const cy = (p0[1] + p1[1]) / 2 - Math.abs(p1[0] - p0[0]) * 0.18;
    // Quadratic Bezier value at t = 0.5
    return [0.25 * p0[0] + 0.5 * cx + 0.25 * p1[0], 0.25 * p0[1] + 0.5 * cy + 0.25 * p1[1]];
  }

  // Polyline arc-length midpoint
  const segLengths: number[] = [];
  let total = 0;
  for (let i = 1; i < pts.length; i += 1) {
    const len = Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]);
    segLengths.push(len);
    total += len;
  }
  if (total === 0) return pts[0]!;

  let target = total / 2;
  for (let i = 0; i < segLengths.length; i += 1) {
    const segLen = segLengths[i]!;
    if (target <= segLen || i === segLengths.length - 1) {
      const a = pts[i]!;
      const b = pts[i + 1]!;
      const t = segLen > 0 ? target / segLen : 0;
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    }
    target -= segLen;
  }
  return pts[Math.floor(pts.length / 2)]!;
}

function traceRoundedPolyline(ctx: CanvasRenderingContext2D, pts: Point[], radius: number) {
  ctx.moveTo(pts[0]![0], pts[0]![1]);
  if (radius <= 0 || pts.length < 3) {
    for (let i = 1; i < pts.length; i += 1) {
      ctx.lineTo(pts[i]![0], pts[i]![1]);
    }
    return;
  }

  for (let i = 1; i < pts.length - 1; i += 1) {
    const prev = pts[i - 1]!;
    const curr = pts[i]!;
    const next = pts[i + 1]!;

    const v1x = prev[0] - curr[0];
    const v1y = prev[1] - curr[1];
    const v2x = next[0] - curr[0];
    const v2y = next[1] - curr[1];
    const len1 = Math.hypot(v1x, v1y);
    const len2 = Math.hypot(v2x, v2y);

    if (len1 < 1 || len2 < 1) {
      ctx.lineTo(curr[0], curr[1]);
      continue;
    }

    const r = Math.min(radius, len1 / 2, len2 / 2);
    const pStartX = curr[0] + (v1x / len1) * r;
    const pStartY = curr[1] + (v1y / len1) * r;
    const pEndX = curr[0] + (v2x / len2) * r;
    const pEndY = curr[1] + (v2y / len2) * r;

    ctx.lineTo(pStartX, pStartY);
    ctx.quadraticCurveTo(curr[0], curr[1], pEndX, pEndY);
  }
  const last = pts[pts.length - 1]!;
  ctx.lineTo(last[0], last[1]);
}

function drawArrowhead(
  ctx: CanvasRenderingContext2D,
  tip: Point,
  from: Point,
  kind: Arrowhead,
  strokeWidth: number,
  color: string,
) {
  if (kind === "none") return;
  const angle = Math.atan2(tip[1] - from[1], tip[0] - from[0]);
  const size = Math.max(10, strokeWidth * 4.2);

  ctx.save();
  ctx.translate(tip[0], tip[1]);
  ctx.rotate(angle);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = strokeWidth;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (kind === "arrow") {
    ctx.beginPath();
    ctx.moveTo(-size, -size * 0.45);
    ctx.lineTo(0, 0);
    ctx.lineTo(-size, size * 0.45);
    ctx.stroke();
  } else if (kind === "triangle") {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-size, -size * 0.45);
    ctx.lineTo(-size, size * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (kind === "dot") {
    ctx.beginPath();
    ctx.arc(-size * 0.35, 0, size * 0.35, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === "bar") {
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.5);
    ctx.lineTo(0, size * 0.5);
    ctx.stroke();
  } else if (kind === "diamond") {
    const half = size * 0.55;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-half, -half * 0.55);
    ctx.lineTo(-half * 2, 0);
    ctx.lineTo(-half, half * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

export function drawLinearElement(
  ctx: CanvasRenderingContext2D,
  el: LinearElement,
  theme: "light" | "dark",
) {
  if (el.points.length < 2) return;
  const strokeColor = resolveThemeColor(el.strokeColor, theme);
  const isElbowed = el.type === "arrow" && (el.routing === "elbowed" || el.elbowed);
  const isCurved = el.type === "arrow" && el.routing === "curved";

  const effectivePoints = isElbowed ? computeElbowPoints(el.points) : el.points;

  if (el.roughness === 0 || isElbowed) {
    ctx.save();
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = el.strokeWidth;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.setLineDash(getStrokeDash(el.strokeStyle, el.strokeWidth));
    ctx.beginPath();

    if (isCurved && effectivePoints.length >= 2) {
      ctx.moveTo(effectivePoints[0]![0], effectivePoints[0]![1]);
      if (effectivePoints.length === 2) {
        const [p0, p1] = effectivePoints as [Point, Point];
        const mx = (p0[0] + p1[0]) / 2;
        const my = (p0[1] + p1[1]) / 2 - Math.abs(p1[0] - p0[0]) * 0.18;
        ctx.quadraticCurveTo(mx, my, p1[0], p1[1]);
      } else {
        for (let i = 1; i < effectivePoints.length - 1; i += 1) {
          const curr = effectivePoints[i]!;
          const next = effectivePoints[i + 1]!;
          ctx.quadraticCurveTo(curr[0], curr[1], (curr[0] + next[0]) / 2, (curr[1] + next[1]) / 2);
        }
        const last = effectivePoints[effectivePoints.length - 1]!;
        ctx.lineTo(last[0], last[1]);
      }
    } else if (isElbowed) {
      const radius = el.type === "arrow" ? (el.elbowRadius ?? 10) : 0;
      traceRoundedPolyline(ctx, effectivePoints, radius);
    } else {
      ctx.moveTo(effectivePoints[0]![0], effectivePoints[0]![1]);
      for (let i = 1; i < effectivePoints.length; i += 1) {
        ctx.lineTo(effectivePoints[i]![0], effectivePoints[i]![1]);
      }
    }
    ctx.stroke();
    ctx.restore();
  } else {
    const drawable = shapeCache.getOrCreate(el, theme, (rg) => {
      const opts = buildRoughOptions(el, strokeColor, "transparent");
      if (isCurved && effectivePoints.length >= 2) {
        const pts: [number, number][] =
          effectivePoints.length === 2
            ? [
                effectivePoints[0]!,
                [
                  (effectivePoints[0]![0] + effectivePoints[1]![0]) / 2,
                  (effectivePoints[0]![1] + effectivePoints[1]![1]) / 2 -
                    Math.abs(effectivePoints[1]![0] - effectivePoints[0]![0]) * 0.16,
                ],
                effectivePoints[1]!,
              ]
            : effectivePoints.map((p) => [p[0], p[1]]);
        return rg.curve(pts, opts);
      }
      return rg.linearPath(
        effectivePoints.map((p) => [p[0], p[1]]),
        opts,
      );
    });
    drawRoughDrawable(ctx, drawable);
  }

  if (el.type === "arrow") {
    const first = effectivePoints[0]!;
    const second = effectivePoints[1]!;
    const last = effectivePoints[effectivePoints.length - 1]!;
    const prev = effectivePoints[effectivePoints.length - 2]!;

    drawArrowhead(ctx, first, second, el.startArrowhead, el.strokeWidth, strokeColor);
    drawArrowhead(ctx, last, prev, el.endArrowhead, el.strokeWidth, strokeColor);

    if (el.label && el.label.trim().length > 0) {
      const [mx, my] = getArrowMidpoint(el);
      const label = el.label.trim();
      ctx.save();
      ctx.font = `600 12px ${getCanvasFontFamily("hand")}`;
      const padX = 8;
      const pillW = ctx.measureText(label).width + padX * 2;
      const pillH = 22;
      traceRoundedRect(ctx, mx - pillW / 2, my - pillH / 2, pillW, pillH, 999);
      ctx.fillStyle = theme === "dark" ? "#000000" : "#FFFFFF";
      ctx.fill();
      ctx.strokeStyle = theme === "dark" ? "#52525B" : "#D4D4D8";
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = theme === "dark" ? "#FAFAFA" : "#09090B";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, mx, my + 0.5);
      ctx.restore();
    }
  }
}
