import type { MindmapNodeElement } from "@unamed/shared";
import { resolveThemeColor } from "../themeColors";
import { traceRoundedRect } from "./common";
import { drawWrappedTextBlock } from "./drawText";

export function drawMindmapEdge(
  ctx: CanvasRenderingContext2D,
  parent: MindmapNodeElement,
  child: MindmapNodeElement,
  theme: "light" | "dark",
) {
  const color = resolveThemeColor(child.branchColor || parent.strokeColor, theme);
  const fromRight = child.x >= parent.x;

  const startX = fromRight ? parent.x + parent.width : parent.x;
  const startY = parent.y + parent.height / 2;
  const endX = fromRight ? child.x : child.x + child.width;
  const endY = child.y + child.height / 2;
  const cpOffset = Math.max(32, Math.abs(endX - startX) * 0.45);

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.25;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.bezierCurveTo(
    fromRight ? startX + cpOffset : startX - cpOffset,
    startY,
    fromRight ? endX - cpOffset : endX + cpOffset,
    endY,
    endX,
    endY,
  );
  ctx.stroke();
  ctx.restore();
}

export function drawMindmapNode(
  ctx: CanvasRenderingContext2D,
  el: MindmapNodeElement,
  theme: "light" | "dark",
  opts: { hideText?: boolean } = {},
) {
  const w = Math.abs(el.width);
  const h = Math.abs(el.height);
  if (w < 4 || h < 4) return;

  const isRoot = el.parentId === null;
  const stroke = resolveThemeColor(el.branchColor || el.strokeColor, theme);
  const fill =
    el.backgroundColor && el.backgroundColor !== "transparent"
      ? resolveThemeColor(el.backgroundColor, theme)
      : isRoot
        ? stroke
        : theme === "dark"
          ? "#000000"
          : "#FFFFFF";
  const textColor = isRoot
    ? el.backgroundColor === "transparent"
      ? "#FFFFFF"
      : resolveThemeColor(el.strokeColor, theme)
    : theme === "dark"
      ? "#FAFAFA"
      : "#09090B";

  ctx.save();
  traceRoundedRect(ctx, 0, 0, w, h, Math.min(14, el.roundness));
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = isRoot ? 2 : 1.5;
  ctx.stroke();
  ctx.restore();

  if (!opts.hideText) {
    drawWrappedTextBlock(ctx, {
      text: el.text,
      width: w,
      height: h,
      fontSize: el.fontSize,
      fontFamily: el.fontFamily,
      textAlign: "center",
      verticalAlign: "middle",
      color: textColor,
      padding: 10,
      autoResize: false,
    });
  }

  if (el.collapsed) {
    ctx.save();
    ctx.fillStyle = stroke;
    ctx.beginPath();
    ctx.arc(el.side === "left" ? -8 : w + 8, h / 2, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "700 10px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("+", el.side === "left" ? -8 : w + 8, h / 2 + 0.5);
    ctx.restore();
  }
}
