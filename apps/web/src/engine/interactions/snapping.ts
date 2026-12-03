import type { CanvasElement } from "@unamed/shared";
import { getCommonBounds, getElementBounds } from "../bounds";
import type { SnapGuide } from "../renderer";

export interface MoveSnapResult {
  dx: number;
  dy: number;
  guides: SnapGuide[];
}

export function computeMoveSnaps(
  movingElements: CanvasElement[],
  allElements: CanvasElement[],
  rawDx: number,
  rawDy: number,
  zoom: number,
  options: { gridSnap?: boolean; gridSize?: number; activePageId?: string } = {},
): MoveSnapResult {
  const baseBounds = getCommonBounds(movingElements);
  if (!baseBounds) return { dx: rawDx, dy: rawDy, guides: [] };

  let dx = rawDx;
  let dy = rawDy;

  if (options.gridSnap && options.gridSize && options.gridSize > 0) {
    const g = options.gridSize;
    const snappedMinX = Math.round((baseBounds.minX + rawDx) / g) * g;
    const snappedMinY = Math.round((baseBounds.minY + rawDy) / g) * g;
    return { dx: snappedMinX - baseBounds.minX, dy: snappedMinY - baseBounds.minY, guides: [] };
  }

  const threshold = 7 / zoom;
  const movingIds = new Set(movingElements.map((el) => el.id));
  const pageId = options.activePageId ?? movingElements[0]?.pageId ?? "page-1";
  const candidates = allElements.filter(
    (el) => !el.isDeleted && !movingIds.has(el.id) && (el.pageId ?? "page-1") === pageId,
  );

  const movingX = [
    baseBounds.minX + rawDx,
    baseBounds.minX + rawDx + baseBounds.width / 2,
    baseBounds.maxX + rawDx,
  ];
  const movingY = [
    baseBounds.minY + rawDy,
    baseBounds.minY + rawDy + baseBounds.height / 2,
    baseBounds.maxY + rawDy,
  ];

  let bestSnapX: { delta: number; pos: number; start: number; end: number } | null = null;
  let bestSnapY: { delta: number; pos: number; start: number; end: number } | null = null;

  for (const other of candidates) {
    const b = getElementBounds(other);
    const otherX = [b.minX, b.minX + b.width / 2, b.maxX];
    const otherY = [b.minY, b.minY + b.height / 2, b.maxY];

    for (const mx of movingX) {
      for (const ox of otherX) {
        const diff = ox - mx;
        if (Math.abs(diff) <= threshold) {
          if (!bestSnapX || Math.abs(diff) < Math.abs(bestSnapX.delta)) {
            bestSnapX = {
              delta: diff,
              pos: ox,
              start: Math.min(b.minY, baseBounds.minY + rawDy) - 12,
              end: Math.max(b.maxY, baseBounds.maxY + rawDy) + 12,
            };
          }
        }
      }
    }

    for (const my of movingY) {
      for (const oy of otherY) {
        const diff = oy - my;
        if (Math.abs(diff) <= threshold) {
          if (!bestSnapY || Math.abs(diff) < Math.abs(bestSnapY.delta)) {
            bestSnapY = {
              delta: diff,
              pos: oy,
              start: Math.min(b.minX, baseBounds.minX + rawDx) - 12,
              end: Math.max(b.maxX, baseBounds.maxX + rawDx) + 12,
            };
          }
        }
      }
    }
  }

  const guides: SnapGuide[] = [];
  if (bestSnapX) {
    dx += bestSnapX.delta;
    guides.push({
      orientation: "vertical",
      position: bestSnapX.pos,
      start: bestSnapX.start,
      end: bestSnapX.end,
    });
  }
  if (bestSnapY) {
    dy += bestSnapY.delta;
    guides.push({
      orientation: "horizontal",
      position: bestSnapY.pos,
      start: bestSnapY.start,
      end: bestSnapY.end,
    });
  }

  return { dx, dy, guides };
}
