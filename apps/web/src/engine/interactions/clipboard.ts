import type { CanvasElement } from "@unamed/shared";
import { bumpElementVersion, randomSeed } from "../elementFactory";

export interface CopiedStyle {
  strokeColor: string;
  backgroundColor: string;
  fillStyle: CanvasElement["fillStyle"];
  strokeWidth: number;
  strokeStyle: CanvasElement["strokeStyle"];
  roughness: number;
  opacity: number;
  roundness: number;
}

export function cloneElementsWithNewIds(
  source: CanvasElement[],
  offsetX = 20,
  offsetY = 20,
  targetPageId?: string,
): CanvasElement[] {
  const idMap = new Map<string, string>();
  const groupMap = new Map<string, string>();
  for (const el of source) {
    idMap.set(el.id, `${el.type}-${crypto.randomUUID().slice(0, 8)}`);
    for (const gid of el.groupIds) {
      if (!groupMap.has(gid)) {
        groupMap.set(gid, `grp-${crypto.randomUUID().slice(0, 8)}`);
      }
    }
  }

  return source.map((el) => {
    const nextId = idMap.get(el.id)!;
    const mappedBound =
      el.boundElements
        ?.filter((b) => idMap.has(b.id))
        .map((b) => ({ ...b, id: idMap.get(b.id)! })) ?? [];

    const baseClone: CanvasElement = {
      ...structuredClone(el),
      id: nextId,
      x: el.x + offsetX,
      y: el.y + offsetY,
      locked: false,
      seed: randomSeed(),
      version: 1,
      versionNonce: randomSeed(),
      updatedAt: Date.now(),
      groupIds: el.groupIds.map((gid) => groupMap.get(gid) ?? gid),
      frameId:
        el.frameId && idMap.has(el.frameId)
          ? idMap.get(el.frameId)!
          : targetPageId && targetPageId !== el.pageId
            ? null
            : el.frameId,
      boundElements: mappedBound.length > 0 ? mappedBound : null,
      ...(targetPageId ? { pageId: targetPageId } : {}),
    };

    if (baseClone.type === "arrow" || baseClone.type === "line") {
      if (baseClone.startBinding && idMap.has(baseClone.startBinding.elementId)) {
        baseClone.startBinding = {
          ...baseClone.startBinding,
          elementId: idMap.get(baseClone.startBinding.elementId)!,
        };
      } else {
        baseClone.startBinding = null;
      }
      if (baseClone.endBinding && idMap.has(baseClone.endBinding.elementId)) {
        baseClone.endBinding = {
          ...baseClone.endBinding,
          elementId: idMap.get(baseClone.endBinding.elementId)!,
        };
      } else {
        baseClone.endBinding = null;
      }
    }

    if (baseClone.type === "text" && baseClone.containerId) {
      baseClone.containerId = idMap.get(baseClone.containerId) ?? null;
    }

    if (baseClone.type === "mindmap-node") {
      baseClone.rootId = idMap.get(baseClone.rootId) ?? nextId;
      baseClone.parentId = baseClone.parentId ? idMap.get(baseClone.parentId) ?? null : null;
    }

    return baseClone;
  });
}

export function extractElementStyle(el: CanvasElement): CopiedStyle {
  return {
    strokeColor: el.strokeColor,
    backgroundColor: el.backgroundColor,
    fillStyle: el.fillStyle,
    strokeWidth: el.strokeWidth,
    strokeStyle: el.strokeStyle,
    roughness: el.roughness,
    opacity: el.opacity,
    roundness: el.roundness,
  };
}

export function applyElementStyle(
  elements: CanvasElement[],
  selectedIds: string[],
  style: CopiedStyle,
): CanvasElement[] {
  const set = new Set(selectedIds);
  return elements.map((el) =>
    !el.isDeleted && !el.locked && set.has(el.id) ? bumpElementVersion({ ...el, ...style }) : el,
  );
}
