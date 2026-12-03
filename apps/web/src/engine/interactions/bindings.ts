import type { ArrowElement, CanvasElement, LineElement, Point } from "@unamed/shared";
import { getElementRawBounds, rotatePoint } from "../bounds";
import { bumpElementVersion } from "../elementFactory";

const BINDABLE_TYPES = new Set<CanvasElement["type"]>([
  "rectangle",
  "ellipse",
  "diamond",
  "sticky",
  "mindmap-node",
  "image",
  "text",
]);

export function isBindableElement(el: CanvasElement): boolean {
  if (el.isDeleted) return false;
  if (el.type === "text" && el.containerId) return false;
  return BINDABLE_TYPES.has(el.type);
}

export function findBindingTarget(
  elements: CanvasElement[],
  sceneX: number,
  sceneY: number,
  excludeIds: Set<string>,
  zoom = 1,
): CanvasElement | null {
  const margin = 18 / zoom;
  for (let i = elements.length - 1; i >= 0; i -= 1) {
    const el = elements[i]!;
    if (excludeIds.has(el.id) || !isBindableElement(el)) continue;
    const b = getElementRawBounds(el);
    const cx = (b.minX + b.maxX) / 2;
    const cy = (b.minY + b.maxY) / 2;
    const [lx, ly] = el.angle ? rotatePoint(sceneX, sceneY, cx, cy, -el.angle) : [sceneX, sceneY];
    if (
      lx >= b.minX - margin &&
      lx <= b.maxX + margin &&
      ly >= b.minY - margin &&
      ly <= b.maxY + margin
    ) {
      return el;
    }
  }
  return null;
}

export function computeEdgeAnchorPoint(
  target: CanvasElement,
  towardX: number,
  towardY: number,
  gap = 6,
): Point {
  const b = getElementRawBounds(target);
  const cx = (b.minX + b.maxX) / 2;
  const cy = (b.minY + b.maxY) / 2;
  const rx = Math.max(1, b.width / 2);
  const ry = Math.max(1, b.height / 2);

  const [lx, ly] = target.angle
    ? rotatePoint(towardX, towardY, cx, cy, -target.angle)
    : [towardX, towardY];

  const dx = lx - cx;
  const dy = ly - cy;
  if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001) {
    return rotatePoint(cx + rx + gap, cy, cx, cy, target.angle);
  }

  let ix = cx;
  let iy = cy;

  if (target.type === "ellipse") {
    const scale = 1 / Math.sqrt((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry));
    const len = Math.hypot(dx * scale, dy * scale) || 1;
    const gFactor = (len + gap) / len;
    ix = cx + dx * scale * gFactor;
    iy = cy + dy * scale * gFactor;
  } else if (target.type === "diamond") {
    const scale = 1 / (Math.abs(dx) / rx + Math.abs(dy) / ry);
    const len = Math.hypot(dx * scale, dy * scale) || 1;
    const gFactor = (len + gap) / len;
    ix = cx + dx * scale * gFactor;
    iy = cy + dy * scale * gFactor;
  } else {
    const sx = Math.abs(dx) > 0 ? rx / Math.abs(dx) : Infinity;
    const sy = Math.abs(dy) > 0 ? ry / Math.abs(dy) : Infinity;
    const scale = Math.min(sx, sy);
    const len = Math.hypot(dx * scale, dy * scale) || 1;
    const gFactor = (len + gap) / len;
    ix = cx + dx * scale * gFactor;
    iy = cy + dy * scale * gFactor;
  }

  return target.angle ? rotatePoint(ix, iy, cx, cy, target.angle) : [ix, iy];
}

function normalizeLinearPoints(el: ArrowElement | LineElement): ArrowElement | LineElement {
  if (el.points.length === 0) return el;
  const originX = el.x + el.points[0]![0];
  const originY = el.y + el.points[0]![1];
  const shifted = el.points.map(([px, py]): Point => [
    el.x + px - originX,
    el.y + py - originY,
  ]);
  let maxX = 0;
  let maxY = 0;
  let minX = 0;
  let minY = 0;
  for (const [px, py] of shifted) {
    if (px < minX) minX = px;
    if (py < minY) minY = py;
    if (px > maxX) maxX = px;
    if (py > maxY) maxY = py;
  }
  return bumpElementVersion({
    ...el,
    x: originX,
    y: originY,
    width: maxX - minX,
    height: maxY - minY,
    points: shifted,
  });
}

export function updateBoundArrows(
  elements: CanvasElement[],
  changedIds: Set<string>,
): CanvasElement[] {
  if (changedIds.size === 0) return elements;
  const byId = new Map(elements.map((el) => [el.id, el]));
  let dirty = false;

  const next = elements.map((el) => {
    if ((el.type !== "arrow" && el.type !== "line") || el.isDeleted) {
      return el;
    }

    const startBound = el.startBinding && changedIds.has(el.startBinding.elementId);
    const endBound = el.endBinding && changedIds.has(el.endBinding.elementId);
    if (!startBound && !endBound) return el;

    const points: Point[] = el.points.map(([px, py]) => [el.x + px, el.y + py]);
    const startTarget = el.startBinding ? byId.get(el.startBinding.elementId) : undefined;
    const endTarget = el.endBinding ? byId.get(el.endBinding.elementId) : undefined;

    if (startTarget && !startTarget.isDeleted) {
      const refPt =
        endTarget && !endTarget.isDeleted
          ? [endTarget.x + endTarget.width / 2, endTarget.y + endTarget.height / 2]
          : points[1] ?? points[0]!;
      points[0] = computeEdgeAnchorPoint(startTarget, refPt[0]!, refPt[1]!, el.startBinding?.gap ?? 6);
    }

    if (endTarget && !endTarget.isDeleted) {
      const refPt =
        startTarget && !startTarget.isDeleted
          ? [startTarget.x + startTarget.width / 2, startTarget.y + startTarget.height / 2]
          : points[points.length - 2] ?? points[points.length - 1]!;
      points[points.length - 1] = computeEdgeAnchorPoint(
        endTarget,
        refPt[0]!,
        refPt[1]!,
        el.endBinding?.gap ?? 6,
      );
    }

    dirty = true;
    const localPts: Point[] = points.map(([gx, gy]) => [gx - points[0]![0], gy - points[0]![1]]);
    return normalizeLinearPoints({
      ...el,
      x: points[0]![0],
      y: points[0]![1],
      points: localPts,
    });
  });

  return dirty ? next : elements;
}

export function syncBoundTextPositions(
  elements: CanvasElement[],
  changedIds: Set<string>,
): CanvasElement[] {
  if (changedIds.size === 0) return elements;
  const byId = new Map(elements.map((el) => [el.id, el]));
  let dirty = false;

  const next = elements.map((el) => {
    if (el.type !== "text" || !el.containerId || !changedIds.has(el.containerId)) {
      return el;
    }
    const container = byId.get(el.containerId);
    if (!container || container.isDeleted) return el;
    dirty = true;
    return bumpElementVersion({
      ...el,
      x: container.x,
      y: container.y,
      width: container.width,
      height: container.height,
      angle: container.angle,
    });
  });

  return dirty ? next : elements;
}

/** Remove dangling bindings, boundElements refs, and frameId links pointing to deleted elements. */
export function cleanupBindingsAfterDeletion(
  elements: CanvasElement[],
  deletedIds: Set<string>,
): CanvasElement[] {
  if (deletedIds.size === 0) return elements;
  let dirty = false;

  const next = elements.map((el) => {
    if (el.isDeleted) return el;

    let updated = el;
    let changed = false;

    if (
      (updated.type === "arrow" || updated.type === "line") &&
      ((updated.startBinding && deletedIds.has(updated.startBinding.elementId)) ||
        (updated.endBinding && deletedIds.has(updated.endBinding.elementId)))
    ) {
      updated = {
        ...updated,
        startBinding:
          updated.startBinding && deletedIds.has(updated.startBinding.elementId)
            ? null
            : updated.startBinding,
        endBinding:
          updated.endBinding && deletedIds.has(updated.endBinding.elementId)
            ? null
            : updated.endBinding,
      };
      changed = true;
    }

    if (updated.boundElements && updated.boundElements.some((b) => deletedIds.has(b.id))) {
      const remaining = updated.boundElements.filter((b) => !deletedIds.has(b.id));
      updated = {
        ...updated,
        boundElements: remaining.length > 0 ? remaining : null,
      };
      changed = true;
    }

    if (updated.frameId && deletedIds.has(updated.frameId)) {
      updated = {
        ...updated,
        frameId: null,
      };
      changed = true;
    }

    if (!changed) return el;
    dirty = true;
    return bumpElementVersion(updated);
  });

  return dirty ? next : elements;
}
