import type { ImageElement } from "@unamed/shared";
import { shapeCache } from "../shapeCache";
import { traceRoundedRect } from "./common";

export function drawImageElement(
  ctx: CanvasRenderingContext2D,
  el: ImageElement,
  theme: "light" | "dark",
  onImageReady?: () => void,
) {
  const w = Math.abs(el.width);
  const h = Math.abs(el.height);
  if (w < 2 || h < 2) return;

  const entry = shapeCache.getImage(el.fileId, onImageReady);

  ctx.save();
  traceRoundedRect(ctx, 0, 0, w, h, el.roundness);
  ctx.clip();

  if (entry.status === "loaded") {
    const [sx, sy] = el.scale;
    if (sx < 0 || sy < 0) {
      ctx.translate(sx < 0 ? w : 0, sy < 0 ? h : 0);
      ctx.scale(sx, sy);
    }
    ctx.drawImage(entry.image, 0, 0, w, h);
  } else {
    ctx.fillStyle = theme === "dark" ? "#000000" : "#FFFFFF";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = theme === "dark" ? "#52525B" : "#D4D4D8";
    ctx.lineWidth = 1.25;
    ctx.strokeRect(0.5, 0.5, w - 1, h - 1);

    ctx.fillStyle = theme === "dark" ? "#A1A1AA" : "#71717A";
    ctx.font = '500 12px "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(entry.status === "error" ? "Image unavailable" : "Loading image...", w / 2, h / 2);
  }

  ctx.restore();
}
