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
  return elements.map((el) => {
    if (!selectedIds.has(el.id) || el.locked) return el;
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
  let newMinX = initialBounds.minX;
  let newMinY = initialBounds.minY;
  let newMaxX = initialBounds.maxX;
  let newMaxY = initialBounds.maxY;

  if (handle.includes("w")) {
    newMinX += dx;
    if (options.fromCenter) newMaxX -= dx;
  }
  if (handle.includes("e")) {
    newMaxX += dx;
    if (options.fromCenter) newMinX -= dx;
  }
  if (handle.includes("n")) {
    newMinY += dy;
    if (options.fromCenter) newMaxY -= dy;
  }
  if (handle.includes("s")) {
    newMaxY += dy;
    if (options.fromCenter) newMinY -= dy;
  }

  let newW = Math.max(8, newMaxX - newMinX);
  let newH = Math.max(8, newMaxY - newMinY);

  if (options.preserveAspect && initialBounds.width > 0 && initialBounds.height > 0) {
    const aspect = initialBounds.width / initialBounds.height;
    if (Math.abs(dx) > Math.abs(dy)) {
      newH = newW / aspect;
    } else {
      newW = newH * aspect;
    }
    if (handle.includes("w")) newMinX = newMaxX - newW;
    if (handle.includes("n")) newMinY = newMaxY - newH;
  }

  const scaleX = newW / Math.max(1, initialBounds.width);
  const scaleY = newH / Math.max(1, initialBounds.height);

  return snapshot.map((el) => {
    if (!selectedIds.has(el.id) || el.locked) return el;
    const nextX = newMinX + (el.x - initialBounds.minX) * scaleX;
    const nextY = newMinY + (el.y - initialBounds.minY) * scaleY;
    const nextW = Math.max(8, el.width * scaleX);
    const nextH = Math.max(8, el.height * scaleY);

    if (el.type === "line" || el.type === "arrow" || el.type === "freedraw") {
      const scaledPoints: Point[] = el.points.map(([px, py]) => [px * scaleX, py * scaleY]);
      return bumpElementVersion({
        ...el,
        x: nextX,
        y: nextY,
        width: nextW,
        height: nextH,
        points: scaledPoints,
      });
    }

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
  const set = new Set(selectedIds);
  const next = [...elements];
  if (direction === "front") {
    const nonSel = next.filter((e) => !set.has(e.id));
    const sel = next.filter((e) => set.has(e.id));
    return [...nonSel, ...sel];
  }
  if (direction === "back") {
    const sel = next.filter((e) => set.has(e.id));
    const nonSel = next.filter((e) => !set.has(e.id));
    return [...sel, ...nonSel];
  }
  if (direction === "forward") {
    for (let i = next.length - 2; i >= 0; i -= 1) {
      if (set.has(next[i]!.id) && !set.has(next[i + 1]!.id)) {
        [next[i], next[i + 1]] = [next[i + 1]!, next[i]!];
      }
    }
    return next;
  }
  for (let i = 1; i < next.length; i += 1) {
    if (set.has(next[i]!.id) && !set.has(next[i - 1]!.id)) {
      [next[i], next[i - 1]] = [next[i - 1]!, next[i]!];
    }
  }
  return next;
}

export function groupSelection(elements: CanvasElement[], selectedIds: string[]): CanvasElement[] {
  if (selectedIds.length < 2) return elements;
  const groupId = `grp-${crypto.randomUUID().slice(0, 8)}`;
  const set = new Set(selectedIds);
  return elements.map((el) =>
    set.has(el.id) ? bumpElementVersion({ ...el, groupIds: [...el.groupIds, groupId] }) : el,
  );
}

export function ungroupSelection(elements: CanvasElement[], selectedIds: string[]): CanvasElement[] {
  const set = new Set(selectedIds);
  const groupsToRemove = new Set<string>();
  for (const el of elements) {
    if (set.has(el.id) && el.groupIds.length > 0) {
      groupsToRemove.add(el.groupIds[el.groupIds.length - 1]!);
    }
  }
  if (groupsToRemove.size === 0) return elements;
  return elements.map((el) => {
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
  const anyUnlocked = elements.some((el) => set.has(el.id) && !el.locked);
  return elements.map((el) =>
    set.has(el.id) ? bumpElementVersion({ ...el, locked: anyUnlocked }) : el,
  );
}
