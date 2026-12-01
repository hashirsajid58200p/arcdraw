import type { ArrowElement, CanvasElement } from "@unamed/shared";
import { bumpElementVersion } from "../elementFactory";
import { getElementBounds } from "../bounds";
import { updateBoundArrows } from "./bindings";

const GAP_X = 48;
const GAP_Y = 48;

/**
 * 1-Click Auto-Tidy Layout:
 * - If movable shapes are connected via bound arrows, lays them out in crisp topological columns.
 * - Otherwise snaps selected/active shapes into an evenly spaced, row-aligned grid.
 */
export function tidyLayout(
  elements: CanvasElement[],
  selectedIds: string[],
  activePageId = "page-1",
): CanvasElement[] {
  const pageMatches = (el: CanvasElement) => (el.pageId ?? "page-1") === activePageId;
  const selSet = new Set(selectedIds);

  const candidates = elements.filter((el) => {
    if (el.isDeleted || el.locked || !pageMatches(el)) return false;
    if (el.type === "arrow" || el.type === "line") return false;
    if (el.type === "text" && el.containerId) return false;
    if (selSet.size >= 2) return selSet.has(el.id);
    return true;
  });

  if (candidates.length < 2) return elements;

  const candidateIds = new Set(candidates.map((c) => c.id));
  const arrows = elements.filter(
    (el): el is ArrowElement =>
      !el.isDeleted &&
      pageMatches(el) &&
      el.type === "arrow" &&
      Boolean(el.startBinding?.elementId && el.endBinding?.elementId) &&
      candidateIds.has(el.startBinding!.elementId) &&
      candidateIds.has(el.endBinding!.elementId),
  );

  // Compute origin anchor (top-left of current cluster)
  let anchorX = Infinity;
  let anchorY = Infinity;
  for (const el of candidates) {
    const b = getElementBounds(el);
    anchorX = Math.min(anchorX, b.minX);
    anchorY = Math.min(anchorY, b.minY);
  }
  anchorX = Math.round(anchorX / 20) * 20;
  anchorY = Math.round(anchorY / 20) * 20;

  const newPosById = new Map<string, { dx: number; dy: number }>();

  if (arrows.length > 0) {
    // Topological layered layout
    const adj = new Map<string, string[]>();
    const inDeg = new Map<string, number>();
    for (const c of candidates) {
      adj.set(c.id, []);
      inDeg.set(c.id, 0);
    }
    for (const a of arrows) {
      const from = a.startBinding!.elementId;
      const to = a.endBinding!.elementId;
      if (from === to) continue;
      adj.get(from)!.push(to);
      inDeg.set(to, (inDeg.get(to) ?? 0) + 1);
    }

    const level = new Map<string, number>();
    const queue = candidates
      .filter((c) => (inDeg.get(c.id) ?? 0) === 0)
      .map((c) => c.id);
    if (queue.length === 0) queue.push(candidates[0]!.id);
    for (const id of queue) level.set(id, 0);

    let head = 0;
    while (head < queue.length) {
      const u = queue[head++]!;
      const uLvl = level.get(u) ?? 0;
      for (const v of adj.get(u) ?? []) {
        if ((level.get(v) ?? -1) < uLvl + 1 && uLvl < candidates.length) {
          level.set(v, uLvl + 1);
          queue.push(v);
        }
      }
    }

    const columns = new Map<number, CanvasElement[]>();
    for (const c of candidates) {
      const lvl = level.get(c.id) ?? 0;
      const list = columns.get(lvl) ?? [];
      list.push(c);
      columns.set(lvl, list);
    }

    const sortedLevels = Array.from(columns.keys()).sort((a, b) => a - b);
    let cursorX = anchorX;
    for (const lvl of sortedLevels) {
      const col = columns.get(lvl)!.sort((a, b) => a.y - b.y);
      const colWidth = Math.max(...col.map((c) => Math.abs(c.width)));
      let cursorY = anchorY;
      for (const el of col) {
        const xOffset = cursorX + (colWidth - Math.abs(el.width)) / 2;
        newPosById.set(el.id, { dx: xOffset - el.x, dy: cursorY - el.y });
        cursorY += Math.abs(el.height) + GAP_Y;
      }
      cursorX += colWidth + GAP_X + 16;
    }
  } else {
    // Grid / Row-aligned tidy layout
    const sorted = [...candidates].sort((a, b) => {
      if (Math.abs(a.y - b.y) > 44) return a.y - b.y;
      return a.x - b.x;
    });
    const cols = Math.min(4, Math.max(2, Math.ceil(Math.sqrt(sorted.length))));

    let rowY = anchorY;
    for (let i = 0; i < sorted.length; i += cols) {
      const row = sorted.slice(i, i + cols);
      const rowH = Math.max(...row.map((el) => Math.abs(el.height)));
      let colX = anchorX;
      for (const el of row) {
        const yCentered = rowY + (rowH - Math.abs(el.height)) / 2;
        newPosById.set(el.id, { dx: colX - el.x, dy: yCentered - el.y });
        colX += Math.abs(el.width) + GAP_X;
      }
      rowY += rowH + GAP_Y;
    }
  }

  const movedIds = new Set<string>();
  const next = elements.map((el) => {
    const delta = newPosById.get(el.id);
    if (delta) {
      movedIds.add(el.id);
      return bumpElementVersion({
        ...el,
        x: Math.round(el.x + delta.dx),
        y: Math.round(el.y + delta.dy),
      });
    }
    if (el.type === "text" && el.containerId && newPosById.has(el.containerId)) {
      const containerDelta = newPosById.get(el.containerId)!;
      return bumpElementVersion({
        ...el,
        x: Math.round(el.x + containerDelta.dx),
        y: Math.round(el.y + containerDelta.dy),
      });
    }
    return el;
  });

  return updateBoundArrows(next, movedIds);
}
