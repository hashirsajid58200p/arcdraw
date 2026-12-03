import { describe, expect, it } from "vitest";
import { createElement } from "@/engine/elementFactory";
import {
  getElementAtPoint,
  hitTestElement,
  hitTestTransformHandle,
  pointToSegmentDistance,
} from "@/engine/geometry/hitTest";
import { SceneHistory } from "@/engine/history";
import {
  panViewport,
  sceneToScreen,
  screenToScene,
  zoomAtPoint,
  zoomToFitBounds,
} from "@/engine/viewport";
import { updateBoundArrows } from "@/engine/interactions/bindings";
import { cloneElementsWithNewIds } from "@/engine/interactions/clipboard";
import { computeMoveSnaps } from "@/engine/interactions/snapping";
import { tidyLayout } from "@/engine/interactions/tidyLayout";
import { reorderZIndex, toggleLockSelection } from "@/engine/interactions/transforms";
import { getArrowMidpoint } from "@/engine/shapes/drawLinear";
import { getStickyVoteBadgeLocalBounds } from "@/engine/shapes/drawSticky";
import { useCanvasStore } from "@/stores/canvasStore";
import type { ArrowElement, StickyElement, TextElement } from "@unamed/shared";

describe("Canvas Engine geometry, viewport, bindings & history", () => {
  it("performs exact world <-> screen transforms and cursor-anchored zoom", () => {
    const vp = { scrollX: 100, scrollY: 50, zoom: 1.5 };
    const [sx, sy] = screenToScene(300, 225, vp);
    const [rx, ry] = sceneToScreen(sx, sy, vp);
    expect(rx).toBeCloseTo(300, 6);
    expect(ry).toBeCloseTo(225, 6);

    // Zooming at (300, 225) keeps the world point under (300, 225) invariant
    const zoomed = zoomAtPoint(vp, 300, 225, 2.5);
    const [sxAfter, syAfter] = screenToScene(300, 225, zoomed);
    expect(sxAfter).toBeCloseTo(sx, 6);
    expect(syAfter).toBeCloseTo(sy, 6);

    const panned = panViewport(vp, 30, -15);
    expect(panned.scrollX).toBeCloseTo(120, 6);
    expect(panned.scrollY).toBeCloseTo(40, 6);

    const fitted = zoomToFitBounds(
      { minX: 0, minY: 0, maxX: 400, maxY: 200, width: 400, height: 200 },
      1000,
      600,
      50,
    );
    expect(fitted.zoom).toBeGreaterThan(0.5);
  });

  it("hit-tests rotated shapes, segments, hollow borders & transform handles", () => {
    const rect = createElement("rectangle", { x: 100, y: 100, width: 120, height: 80 });
    // Hollow rectangle hits border, misses center unless overrideShouldTestInside=true
    expect(hitTestElement(rect, 100, 140, 1)).toBe(true);
    expect(hitTestElement(rect, 160, 140, 1, false)).toBe(false);
    expect(hitTestElement(rect, 160, 140, 1, true)).toBe(true);

    // Rotated 45 degrees
    rect.angle = Math.PI / 4;
    rect.backgroundColor = "#EFF6FF";
    expect(hitTestElement(rect, 160, 140, 1)).toBe(true);

    expect(pointToSegmentDistance(5, 5, 0, 0, 10, 0)).toBeCloseTo(5, 6);

    const topMatch = getElementAtPoint([rect], 160, 140, 1);
    expect(topMatch?.id).toBe(rect.id);

    const handle = hitTestTransformHandle(
      { minX: 100, minY: 100, maxX: 220, maxY: 180, width: 120, height: 80 },
      0,
      224,
      184,
      1,
    );
    expect(handle).toBe("se");
  });

  it("updates bound arrows when connected shapes move", () => {
    const a = createElement("rectangle", { x: 0, y: 0, width: 100, height: 60 });
    const b = createElement("rectangle", { x: 200, y: 0, width: 100, height: 60 });
    const arrow = createElement("arrow", {
      x: 106,
      y: 30,
      points: [
        [0, 0],
        [88, 0],
      ],
    }) as ArrowElement;
    arrow.startBinding = { elementId: a.id, focus: 0, gap: 6 };
    arrow.endBinding = { elementId: b.id, focus: 0, gap: 6 };

    const movedB = { ...b, x: 300, y: 100 };
    const updated = updateBoundArrows([a, movedB, arrow], new Set([movedB.id]));
    const updatedArrow = updated[2] as ArrowElement;
    const endGlobalY = updatedArrow.y + updatedArrow.points[1]![1];
    expect(endGlobalY).toBeGreaterThan(50);
  });

  it("maintains bounded undo/redo history", () => {
    const h = new SceneHistory();
    const s0 = [createElement("rectangle", { x: 0, y: 0 })];
    const s1 = [...s0, createElement("ellipse", { x: 50, y: 50 })];

    h.push(s0);
    expect(h.canUndo()).toBe(true);
    expect(h.canRedo()).toBe(false);

    const undone = h.undo(s1);
    expect(undone).toHaveLength(1);
    expect(h.canRedo()).toBe(true);

    const redone = h.redo(undone!);
    expect(redone).toHaveLength(2);
  });

  it("tidies connected and grid shapes cleanly and computes arrow midpoint & sticky vote bounds", () => {
    const r1 = createElement("rectangle", { x: 420, y: 310, width: 120, height: 60 });
    const r2 = createElement("rectangle", { x: 120, y: 120, width: 120, height: 60 });
    const arr = createElement("arrow", {
      x: 246,
      y: 150,
      points: [
        [0, 0],
        [100, 120],
      ],
    }) as ArrowElement;
    arr.startBinding = { elementId: r2.id, focus: 0, gap: 6 };
    arr.endBinding = { elementId: r1.id, focus: 0, gap: 6 };

    const tidied = tidyLayout([r1, r2, arr], [], "page-1");
    const tr2 = tidied.find((e) => e.id === r2.id)!;
    const tr1 = tidied.find((e) => e.id === r1.id)!;
    // Root node should be placed cleanly to the left of downstream node
    expect(tr2.x).toBeLessThan(tr1.x);

    const mid = getArrowMidpoint(arr);
    expect(mid[0]).toBeCloseTo(50, 4);
    expect(mid[1]).toBeCloseTo(60, 4);

    const sticky = createElement("sticky", { x: 0, y: 0, width: 180, height: 160 }) as StickyElement;
    const vb = getStickyVoteBadgeLocalBounds(sticky);
    expect(vb.x).toBeGreaterThan(100);
    expect(vb.y).toBeGreaterThan(100);

    const codeBlock = createElement("code-block", { x: 20, y: 20 });
    expect(codeBlock.type).toBe("code-block");
    expect(hitTestElement(codeBlock, 60, 60, 1)).toBe(true);
  });

  it("locks, unlocks (including mixed selections & bound text), and deletes cleanly", () => {
    const st = useCanvasStore.getState();
    st.resetHistory();
    st.setBoardMeta({ boardId: "test-lock", boardTitle: "Lock Test", readOnly: false });
    st.setPages([{ id: "page-1", name: "Page 1" }]);
    st.setActivePageId("page-1");

    const box = createElement("rectangle", { x: 10, y: 10, width: 120, height: 80, pageId: "page-1" });
    const label = createElement("text", {
      x: 10,
      y: 10,
      width: 120,
      height: 80,
      text: "Hello",
      pageId: "page-1",
    }) as TextElement;
    label.containerId = box.id;
    box.boundElements = [{ id: label.id, type: "text" }];

    const extra = createElement("ellipse", { x: 220, y: 20, width: 80, height: 80, pageId: "page-1" });
    const arrow = createElement("arrow", {
      x: 130,
      y: 50,
      points: [
        [0, 0],
        [90, 0],
      ],
      pageId: "page-1",
    }) as ArrowElement;
    arrow.startBinding = { elementId: box.id, focus: 0, gap: 6 };
    arrow.endBinding = { elementId: extra.id, focus: 0, gap: 6 };

    st.replaceElementsTransient([box, label, extra, arrow]);
    st.setSelectedIds([box.id]);

    // 1. Lock box -> cascades to bound text
    st.toggleLockSelected();
    let cur = useCanvasStore.getState();
    expect(cur.elements.find((e) => e.id === box.id)?.locked).toBe(true);
    expect(cur.elements.find((e) => e.id === label.id)?.locked).toBe(true);

    // Deleting while locked must not delete OR create a bogus no-op history step
    const revBefore = cur.revision;
    st.deleteSelected();
    cur = useCanvasStore.getState();
    expect(cur.elements.find((e) => e.id === box.id)?.isDeleted).toBe(false);
    expect(cur.revision).toBe(revBefore);

    // 2. Mixed selection (locked box + unlocked extra): toggleLockSelected must unlock ALL
    st.setSelectedIds([box.id, extra.id]);
    st.toggleLockSelected();
    cur = useCanvasStore.getState();
    expect(cur.elements.find((e) => e.id === box.id)?.locked).toBe(false);
    expect(cur.elements.find((e) => e.id === label.id)?.locked).toBe(false);
    expect(cur.elements.find((e) => e.id === extra.id)?.locked).toBe(false);

    // 3. Delete box after unlocking -> cascades to bound text and cleans up arrow startBinding
    st.setSelectedIds([box.id]);
    st.deleteSelected();
    cur = useCanvasStore.getState();
    expect(cur.elements.find((e) => e.id === box.id)?.isDeleted).toBe(true);
    expect(cur.elements.find((e) => e.id === label.id)?.isDeleted).toBe(true);
    const updatedArrow = cur.elements.find((e) => e.id === arrow.id) as ArrowElement;
    expect(updatedArrow.startBinding).toBeNull();
    expect(updatedArrow.endBinding?.elementId).toBe(extra.id);

    // Direct helper check: all unlocked -> locks; any locked -> unlocks
    const lockedPair = toggleLockSelection([box, extra], [box.id, extra.id]);
    expect(lockedPair.every((e) => e.locked)).toBe(true);
    const unlockedPair = toggleLockSelection([lockedPair[0]!, extra], [box.id, extra.id]);
    expect(unlockedPair.every((e) => !e.locked)).toBe(true);
  });

  it("keeps bound text layered with container on Z-index reorder & isolates pages on paste/snap/selectAll", () => {
    const r = createElement("rectangle", { x: 0, y: 0, width: 100, height: 60, pageId: "page-1" });
    const t = createElement("text", { x: 0, y: 0, text: "Label", pageId: "page-1" }) as TextElement;
    t.containerId = r.id;
    r.boundElements = [{ id: t.id, type: "text" }];
    r.groupIds = ["grp-orig"];

    const other = createElement("ellipse", { x: 20, y: 20, width: 80, height: 80, pageId: "page-1" });
    const front = reorderZIndex([r, other, t], [r.id], "front");
    const rIdx = front.findIndex((e) => e.id === r.id);
    const tIdx = front.findIndex((e) => e.id === t.id);
    expect(rIdx).toBeGreaterThan(0);
    expect(tIdx).toBeGreaterThan(rIdx);

    // Clone/paste remaps groups, boundElements & targetPageId while unlocking
    const cloned = cloneElementsWithNewIds([{ ...r, locked: true }, { ...t, locked: true }], 30, 30, "page-2");
    expect(cloned[0]!.pageId).toBe("page-2");
    expect(cloned[0]!.locked).toBe(false);
    expect(cloned[0]!.groupIds[0]).not.toBe("grp-orig");
    expect(cloned[0]!.boundElements?.[0]?.id).toBe(cloned[1]!.id);
    expect((cloned[1] as TextElement).containerId).toBe(cloned[0]!.id);

    // Snapping stays isolated to active page
    const page2El = createElement("rectangle", { x: 5, y: 5, width: 50, height: 50, pageId: "page-2" });
    const snap = computeMoveSnaps([r], [r, page2El], 4, 4, 1, { activePageId: "page-1" });
    expect(snap.guides).toHaveLength(0);
    expect(snap.dx).toBe(4);

    // Select all & nudge respect activePageId and locks
    const st = useCanvasStore.getState();
    st.resetHistory();
    st.setPages([
      { id: "page-1", name: "Page 1" },
      { id: "page-2", name: "Page 2" },
    ]);
    st.setActivePageId("page-1");
    const lockedBox = { ...createElement("rectangle", { x: 300, y: 300, pageId: "page-1" }), locked: true };
    const unlockedBox = createElement("rectangle", { x: 100, y: 100, pageId: "page-1" });
    st.replaceElementsTransient([lockedBox, unlockedBox, page2El]);
    st.selectAllOnActivePage();
    expect(useCanvasStore.getState().selectedIds).toEqual([unlockedBox.id]);
    st.nudgeSelected(10, -5);
    const moved = useCanvasStore.getState().elements.find((e) => e.id === unlockedBox.id)!;
    expect(moved.x).toBe(110);
    expect(moved.y).toBe(95);
  });
});
