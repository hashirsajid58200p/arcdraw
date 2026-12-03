import type { CanvasElement, Point } from "@unamed/shared";
import { getElementBounds } from "../bounds";
import { bumpElementVersion } from "../elementFactory";
import type { TransformHandleType } from "../geometry/hitTest";
import type { Bounds } from "../viewport";

export type AlignmentKind = "left" | "center" | "right" | "top" | "middle" | "bottom";
export type ZOrderDirection = "forward" | "backward" | "front" | "back";

export function moveElements(
  elements: CanvasElement[],
  selectedIds: Set<string>,
  dx: number,
  dy: number,
): CanvasElement[] {
  if (dx === 0 && dy === 0) return elements;
  return elements.map((el) => {
    if (el.isDeleted || !selectedIds.has(el.id) || el.locked) return el;
    return bumpElementVersion({ ...el, x: el.x + dx, y: el.y + dy });
  });
}

export function resizeElementsFromSnapshot(
  snapshot: CanvasElement[],
  selectedIds: Set<string>,
  initialBounds: Bounds,
  handle: Exclude<TransformHandleType, "rotation">,
  dx: number,
  dy: number,
  options: { preserveAspect?: boolean; fromCenter?: boolean } = {},
): CanvasElement[] {
  const fromCenter = Boolean(options.fromCenter);
  const hasH = handle.includes("e") || handle.includes("w");
  const hasV = handle.includes("n") || handle.includes("s");

  let anchorX = initialBounds.minX;
  let anchorY = initialBounds.minY;
  let movingX = initialBounds.maxX;
  let movingY = initialBounds.maxY;

  if (fromCenter) {
    const cx = (initialBounds.minX + initialBounds.maxX) / 2;
    const cy = (initialBounds.minY + initialBounds.maxY) / 2;
    const halfW = initialBounds.width / 2;
    const halfH = initialBounds.height / 2;
    const signedHalfW = handle.includes("e")
      ? halfW + dx
      : handle.includes("w")
        ? halfW - dx
        : halfW;
    const signedHalfH = handle.includes("s")
      ? halfH + dy
      : handle.includes("n")
        ? halfH - dy
        : halfH;
    anchorX = cx - signedHalfW;
    movingX = cx + signedHalfW;
    anchorY = cy - signedHalfH;
    movingY = cy + signedHalfH;
  } else {
    if (handle.includes("w")) {
      anchorX = initialBounds.maxX;
      movingX = initialBounds.minX + dx;
    } else if (handle.includes("e")) {
      anchorX = initialBounds.minX;
      movingX = initialBounds.maxX + dx;
    }

    if (handle.includes("n")) {
      anchorY = initialBounds.maxY;
      movingY = initialBounds.minY + dy;
    } else if (handle.includes("s")) {
      anchorY = initialBounds.minY;
      movingY = initialBounds.maxY + dy;
    }
  }

  let rawSpanX = movingX - anchorX;
  let rawSpanY = movingY - anchorY;

  if (options.preserveAspect && initialBounds.width > 0 && initialBounds.height > 0) {
    const aspect = initialBounds.width / initialBounds.height;
    const absX = Math.max(8, Math.abs(rawSpanX));
    const absY = Math.max(8, Math.abs(rawSpanY));
    const useX = hasH && (!hasV || absX / aspect >= absY);
    if (useX) {
      const targetH = absX / aspect;
      rawSpanY = (rawSpanY >= 0 ? 1 : -1) * targetH;
      if (fromCenter) {
        const cy = (initialBounds.minY + initialBounds.maxY) / 2;
        anchorY = cy - rawSpanY / 2;
        movingY = cy + rawSpanY / 2;
      } else {
        movingY = anchorY + rawSpanY;
      }
    } else if (hasV) {
      const targetW = absY * aspect;
      rawSpanX = (rawSpanX >= 0 ? 1 : -1) * targetW;
      if (fromCenter) {
        const cx = (initialBounds.minX + initialBounds.maxX) / 2;
        anchorX = cx - rawSpanX / 2;
        movingX = cx + rawSpanX / 2;
      } else {
        movingX = anchorX + rawSpanX;
      }
    }
  }

  const signX = rawSpanX < 0 ? -1 : 1;
  const signY = rawSpanY < 0 ? -1 : 1;
  const newW = Math.max(8, Math.abs(rawSpanX));
  const newH = Math.max(8, Math.abs(rawSpanY));

  const newMinX = fromCenter
    ? (initialBounds.minX + initialBounds.maxX) / 2 - newW / 2
    : signX > 0
      ? anchorX
      : anchorX - newW;
  const newMinY = fromCenter
    ? (initialBounds.minY + initialBounds.maxY) / 2 - newH / 2
    : signY > 0
      ? anchorY
      : anchorY - newH;

  const baseW = Math.max(1, initialBounds.width);
  const baseH = Math.max(1, initialBounds.height);
  const scaleX = newW / baseW;
  const scaleY = newH / baseH;

  return snapshot.map((el) => {
    if (el.isDeleted || !selectedIds.has(el.id) || el.locked) return el;

    const relMinX = el.x - initialBounds.minX;
    const relMinY = el.y - initialBounds.minY;
    const nextW = Math.max(8, el.width * scaleX);
    const nextH = Math.max(8, el.height * scaleY);

    if (el.type === "line" || el.type === "arrow" || el.type === "freedraw") {
      const relPts = el.points.map(([px, py]): Point => {
        const gx = el.x + px - initialBounds.minX;
        const gy = el.y + py - initialBounds.minY;
        const nx = signX > 0 ? newMinX + gx * scaleX : newMinX + (baseW - gx) * scaleX;
        const ny = signY > 0 ? newMinY + gy * scaleY : newMinY + (baseH - gy) * scaleY;
        return [nx, ny];
      });
      const originX = relPts[0]?.[0] ?? newMinX;
      const originY = relPts[0]?.[1] ?? newMinY;
      const localPts: Point[] = relPts.map(([gx, gy]) => [gx - originX, gy - originY]);
      return bumpElementVersion({
        ...el,
        x: originX,
        y: originY,
        width: nextW,
        height: nextH,
        points: localPts,
      });
    }

    const nextX =
      signX > 0
        ? newMinX + relMinX * scaleX
        : newMinX + (baseW - (relMinX + el.width)) * scaleX;
    const nextY =
      signY > 0
        ? newMinY + relMinY * scaleY
        : newMinY + (baseH - (relMinY + el.height)) * scaleY;

    return bumpElementVersion({
      ...el,
      x: nextX,
      y: nextY,
      width: nextW,
      height: nextH,
    });
  });
}

export function rotateElementsFromSnapshot(
  snapshot: CanvasElement[],
  selectedIds: Set<string>,
  centerX: number,
  centerY: number,
  deltaAngle: number,
  snap15Deg = false,
): CanvasElement[] {
  const step = Math.PI / 12;
  const angleOffset = snap15Deg ? Math.round(deltaAngle / step) * step : deltaAngle;

  return snapshot.map((el) => {
    if (!selectedIds.has(el.id) || el.locked) return el;
    if (selectedIds.size === 1) {
      return bumpElementVersion({ ...el, angle: el.angle + angleOffset });
    }

    const ex = el.x + el.width / 2;
    const ey = el.y + el.height / 2;
    const cos = Math.cos(angleOffset);
    const sin = Math.sin(angleOffset);
    const rx = centerX + (ex - centerX) * cos - (ey - centerY) * sin;
    const ry = centerY + (ex - centerX) * sin + (ey - centerY) * cos;

    return bumpElementVersion({
      ...el,
      x: rx - el.width / 2,
      y: ry - el.height / 2,
      angle: el.angle + angleOffset,
    });
  });
}

export function alignElements(
  elements: CanvasElement[],
  selectedIds: string[],
  kind: AlignmentKind,
): CanvasElement[] {
  const selected = elements.filter((el) => selectedIds.includes(el.id) && !el.isDeleted && !el.locked);
  if (selected.length < 2) return elements;

  const boxes = selected.map((el) => ({ el, b: getElementBounds(el) }));
  const minX = Math.min(...boxes.map((x) => x.b.minX));
  const maxX = Math.max(...boxes.map((x) => x.b.maxX));
  const minY = Math.min(...boxes.map((x) => x.b.minY));
  const maxY = Math.max(...boxes.map((x) => x.b.maxY));
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;

  const updates = new Map<string, { dx: number; dy: number }>();
  for (const { el, b } of boxes) {
    let dx = 0;
    let dy = 0;
    if (kind === "left") dx = minX - b.minX;
    if (kind === "center") dx = midX - (b.minX + b.width / 2);
    if (kind === "right") dx = maxX - b.maxX;
    if (kind === "top") dy = minY - b.minY;
    if (kind === "middle") dy = midY - (b.minY + b.height / 2);
    if (kind === "bottom") dy = maxY - b.maxY;
    updates.set(el.id, { dx, dy });
  }

  return elements.map((el) => {
    const delta = updates.get(el.id);
    if (!delta) return el;
    return bumpElementVersion({ ...el, x: el.x + delta.dx, y: el.y + delta.dy });
  });
}

export function distributeElements(
  elements: CanvasElement[],
  selectedIds: string[],
  axis: "horizontal" | "vertical",
): CanvasElement[] {
  const selected = elements.filter((el) => selectedIds.includes(el.id) && !el.isDeleted && !el.locked);
  if (selected.length < 3) return elements;

  const boxes = selected
    .map((el) => ({ el, b: getElementBounds(el) }))
    .sort((a, b) => (axis === "horizontal" ? a.b.minX - b.b.minX : a.b.minY - b.b.minY));

  const first = boxes[0]!;
  const last = boxes[boxes.length - 1]!;
  const totalSpan =
    axis === "horizontal" ? last.b.maxX - first.b.minX : last.b.maxY - first.b.minY;
  const occupied = boxes.reduce(
    (sum, item) => sum + (axis === "horizontal" ? item.b.width : item.b.height),
    0,
  );
  const gap = (totalSpan - occupied) / (boxes.length - 1);

  const updates = new Map<string, { dx: number; dy: number }>();
  let cursor = axis === "horizontal" ? first.b.minX : first.b.minY;
  for (const item of boxes) {
    if (axis === "horizontal") {
      updates.set(item.el.id, { dx: cursor - item.b.minX, dy: 0 });
      cursor += item.b.width + gap;
    } else {
      updates.set(item.el.id, { dx: 0, dy: cursor - item.b.minY });
      cursor += item.b.height + gap;
    }
  }

  return elements.map((el) => {
    const delta = updates.get(el.id);
    if (!delta) return el;
    return bumpElementVersion({ ...el, x: el.x + delta.dx, y: el.y + delta.dy });
  });
}

export function reorderZIndex(
  elements: CanvasElement[],
  selectedIds: string[],
  direction: ZOrderDirection,
): CanvasElement[] {
  const baseSet = new Set(selectedIds);
  const movableSet = new Set<string>();
  for (const el of elements) {
    if (el.isDeleted || el.locked) continue;
    if (
      baseSet.has(el.id) ||
      (el.type === "text" && el.containerId != null && baseSet.has(el.containerId))
    ) {
      movableSet.add(el.id);
    }
  }
  if (movableSet.size === 0) return elements;

  const next = [...elements];
  if (direction === "front") {
    const nonSel = next.filter((e) => !movableSet.has(e.id));
    const sel = next.filter((e) => movableSet.has(e.id));
    return [...nonSel, ...sel];
  }
  if (direction === "back") {
    const sel = next.filter((e) => movableSet.has(e.id));
    const nonSel = next.filter((e) => !movableSet.has(e.id));
    return [...sel, ...nonSel];
  }
  if (direction === "forward") {
    for (let i = next.length - 2; i >= 0; i -= 1) {
      if (movableSet.has(next[i]!.id) && !movableSet.has(next[i + 1]!.id)) {
        [next[i], next[i + 1]] = [next[i + 1]!, next[i]!];
      }
    }
    return next;
  }
  for (let i = 1; i < next.length; i += 1) {
    if (movableSet.has(next[i]!.id) && !movableSet.has(next[i - 1]!.id)) {
      [next[i], next[i - 1]] = [next[i - 1]!, next[i]!];
    }
  }
  return next;
}

export function groupSelection(elements: CanvasElement[], selectedIds: string[]): CanvasElement[] {
  const set = new Set(selectedIds);
  const unlockedTargets = elements.filter((el) => !el.isDeleted && !el.locked && set.has(el.id));
  if (unlockedTargets.length < 2) return elements;
  const targetIds = new Set(unlockedTargets.map((el) => el.id));
  const groupId = `grp-${crypto.randomUUID().slice(0, 8)}`;
  return elements.map((el) =>
    targetIds.has(el.id) ? bumpElementVersion({ ...el, groupIds: [...el.groupIds, groupId] }) : el,
  );
}

export function ungroupSelection(elements: CanvasElement[], selectedIds: string[]): CanvasElement[] {
  const set = new Set(selectedIds);
  const groupsToRemove = new Set<string>();
  for (const el of elements) {
    if (!el.isDeleted && !el.locked && set.has(el.id) && el.groupIds.length > 0) {
      groupsToRemove.add(el.groupIds[el.groupIds.length - 1]!);
    }
  }
  if (groupsToRemove.size === 0) return elements;
  return elements.map((el) => {
    if (el.isDeleted || el.locked) return el;
    const remaining = el.groupIds.filter((g) => !groupsToRemove.has(g));
    return remaining.length !== el.groupIds.length
      ? bumpElementVersion({ ...el, groupIds: remaining })
      : el;
  });
}

export function toggleLockSelection(
  elements: CanvasElement[],
  selectedIds: string[],
): CanvasElement[] {
  const set = new Set(selectedIds);
  const activeSelected = elements.filter((el) => !el.isDeleted && set.has(el.id));
  if (activeSelected.length === 0) return elements;

  // Match Excalidraw: lock only when ALL selected elements are unlocked; if any is locked, unlock all.
  const nextLocked = activeSelected.every((el) => !el.locked);
  let dirty = false;

  const next = elements.map((el) => {
    if (el.isDeleted) return el;
    const matches =
      set.has(el.id) || (el.type === "text" && el.containerId != null && set.has(el.containerId));
    if (!matches || el.locked === nextLocked) return el;
    dirty = true;
    return bumpElementVersion({ ...el, locked: nextLocked });
  });

  return dirty ? next : elements;
}

export function unlockAllOnPage(
  elements: CanvasElement[],
  activePageId = "page-1",
): { elements: CanvasElement[]; unlockedIds: string[] } {
  const unlockedIds: string[] = [];
  const next = elements.map((el) => {
    if (el.isDeleted || !el.locked || (el.pageId ?? "page-1") !== activePageId) {
      return el;
    }
    if (!(el.type === "text" && el.containerId)) {
      unlockedIds.push(el.id);
    }
    return bumpElementVersion({ ...el, locked: false });
  });
  return {
    elements: unlockedIds.length > 0 ? next : elements,
    unlockedIds,
  };
}
