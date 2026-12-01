import type { DiamondElement, EllipseElement, RectangleElement } from "@unamed/shared";
import { buildRoughOptions, shapeCache } from "../shapeCache";
import { resolveThemeColor } from "../themeColors";
import { drawRoughDrawable, getStrokeDash, traceRoundedRect } from "./common";

type BasicShape = RectangleElement | EllipseElement | DiamondElement;

function buildRoundedRectSvgPath(w: number, h: number, rRaw: number): string {
  const r = Math.min(rRaw, w / 2, h / 2);
  if (r <= 0) {
    return `M 0 0 L ${w} 0 L ${w} ${h} L 0 ${h} Z`;
  }
  return [
    `M ${r} 0`,
    `L ${w - r} 0`,
    `Q ${w} 0 ${w} ${r}`,
    `L ${w} ${h - r}`,
    `Q ${w} ${h} ${w - r} ${h}`,
    `L ${r} ${h}`,
    `Q 0 ${h} 0 ${h - r}`,
    `L 0 ${r}`,
    `Q 0 0 ${r} 0`,
    "Z",
  ].join(" ");
}

export function drawBasicShape(
  ctx: CanvasRenderingContext2D,
  el: BasicShape,
  theme: "light" | "dark",
) {
  const w = Math.abs(el.width);
  const h = Math.abs(el.height);
  if (w < 0.5 || h < 0.5) return;

  const strokeColor = resolveThemeColor(el.strokeColor, theme);
  const bgColor = resolveThemeColor(el.backgroundColor, theme);

  // Architect mode (roughness === 0): crisp native Canvas2D geometry
  if (el.roughness === 0) {
    ctx.save();
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = el.strokeWidth;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.setLineDash(getStrokeDash(el.strokeStyle, el.strokeWidth));

    if (el.type === "rectangle") {
      traceRoundedRect(ctx, 0, 0, w, h, el.roundness);
    } else if (el.type === "ellipse") {
      ctx.beginPath();
      ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
    } else {
      ctx.beginPath();
      ctx.moveTo(w / 2, 0);
      ctx.lineTo(w, h / 2);
      ctx.lineTo(w / 2, h);
      ctx.lineTo(0, h / 2);
      ctx.closePath();
    }

    if (bgColor !== "transparent") {
      ctx.fillStyle = bgColor;
      ctx.fill();
    }
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Hand-drawn RoughJS mode cached by (id, versionNonce, theme)
  const drawable = shapeCache.getOrCreate(el, theme, (rg) => {
    const opts = buildRoughOptions(el, strokeColor, bgColor);
    if (el.type === "rectangle") {
      if (el.roundness > 0) {
        return rg.path(buildRoundedRectSvgPath(w, h, el.roundness), opts);
      }
      return rg.rectangle(0, 0, w, h, opts);
    }
    if (el.type === "ellipse") {
      return rg.ellipse(w / 2, h / 2, w, h, opts);
    }
    return rg.polygon(
      [
        [w / 2, 0],
        [w, h / 2],
        [w / 2, h],
        [0, h / 2],
      ],
      opts,
    );
  });

  drawRoughDrawable(ctx, drawable);
}
