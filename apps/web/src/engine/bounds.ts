import type { CanvasElement, Point } from "@unamed/shared";
import type { Bounds } from "./viewport";

export function rotatePoint(px: number, py: number, cx: number, cy: number, angle: number): Point {
  if (angle === 0) return [px, py];
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const dx = px - cx;
  const dy = py - cy;
  return [cx + dx * cos - dy * sin, cy + dx * sin + dy * cos];
}

export function getElementRawBounds(el: CanvasElement): Bounds {
  if (el.type === "line" || el.type === "arrow" || el.type === "freedraw") {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const pt of el.points) {
      const gx = el.x + pt[0];
      const gy = el.y + pt[1];
      if (gx < minX) minX = gx;
      if (gy < minY) minY = gy;
      if (gx > maxX) maxX = gx;
      if (gy > maxY) maxY = gy;
    }
    if (!Number.isFinite(minX)) {
      return { minX: el.x, minY: el.y, maxX: el.x, maxY: el.y, width: 0, height: 0 };
    }
    return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
  }

  const minX = Math.min(el.x, el.x + el.width);
  const maxX = Math.max(el.x, el.x + el.width);
  const minY = Math.min(el.y, el.y + el.height);
  const maxY = Math.max(el.y, el.y + el.height);
  return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
}

export function getElementBounds(el: CanvasElement): Bounds {
  const raw = getElementRawBounds(el);
  if (!el.angle) return raw;

  const cx = (raw.minX + raw.maxX) / 2;
  const cy = (raw.minY + raw.maxY) / 2;
  const corners: Point[] = [
    rotatePoint(raw.minX, raw.minY, cx, cy, el.angle),
    rotatePoint(raw.maxX, raw.minY, cx, cy, el.angle),
    rotatePoint(raw.maxX, raw.maxY, cx, cy, el.angle),
    rotatePoint(raw.minX, raw.maxY, cx, cy, el.angle),
  ];

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of corners) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
}

export function getCommonBounds(elements: CanvasElement[]): Bounds | null {
  if (elements.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const el of elements) {
    if (el.isDeleted) continue;
    const b = getElementBounds(el);
    if (b.minX < minX) minX = b.minX;
    if (b.minY < minY) minY = b.minY;
    if (b.maxX > maxX) maxX = b.maxX;
    if (b.maxY > maxY) maxY = b.maxY;
  }

  if (!Number.isFinite(minX)) return null;
  return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
}

export function isBoundsIntersecting(a: Bounds, b: Bounds): boolean {
  return a.minX <= b.maxX && a.maxX >= b.minX && a.minY <= b.maxY && a.maxY >= b.minY;
}
