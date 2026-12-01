"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Frame, X } from "lucide-react";
import type { FrameElement, ViewportState } from "@unamed/shared";
import {
  createElement,
  getCommonBounds,
  getElementBounds,
  zoomToFitBounds,
} from "@/engine";
import { useCanvasStore } from "@/stores/canvasStore";
import { useViewportStore } from "@/stores/viewportStore";

export function PresentationBar({
  active,
  onExit,
}: {
  active: boolean;
  onExit: () => void;
}) {
  const elements = useCanvasStore((s) => s.elements);
  const activePageId = useCanvasStore((s) => s.activePageId);
  const frames = useMemo(
    () =>
      elements.filter(
        (el): el is FrameElement =>
          el.type === "frame" && !el.isDeleted && (el.pageId ?? "page-1") === activePageId,
      ),
    [elements, activePageId],
  );
  const [index, setIndex] = useState(0);

  const animateToBounds = useCallback((bounds: ReturnType<typeof getElementBounds>) => {
    const target = zoomToFitBounds(
      bounds,
      window.innerWidth,
      window.innerHeight,
      112,
    );
    const start: ViewportState = {
      scrollX: useViewportStore.getState().scrollX,
      scrollY: useViewportStore.getState().scrollY,
      zoom: useViewportStore.getState().zoom,
    };
    const t0 = performance.now();
    const duration = 380;

    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / duration);
      const ease = 1 - Math.pow(1 - p, 3);
      useViewportStore.getState().setViewport({
        scrollX: start.scrollX + (target.scrollX - start.scrollX) * ease,
        scrollY: start.scrollY + (target.scrollY - start.scrollY) * ease,
        zoom: start.zoom + (target.zoom - start.zoom) * ease,
      });
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, []);

  useEffect(() => {
    if (!active) return;
    useCanvasStore.getState().setSelectedIds([]);
    if (frames.length > 0) {
      const safeIdx = Math.min(index, frames.length - 1);
      animateToBounds(getElementBounds(frames[safeIdx]!));
      return;
    }
    const pageEls = elements.filter(
      (el) => !el.isDeleted && (el.pageId ?? "page-1") === activePageId,
    );
    const common = getCommonBounds(pageEls);
    if (common) {
      animateToBounds(common);
    }
  }, [active, index, frames, elements, activePageId, animateToBounds]);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") setIndex((i) => Math.min(frames.length - 1, i + 1));
      if (e.key === "ArrowLeft") setIndex((i) => Math.max(0, i - 1));
      if (e.key === "Escape") onExit();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, frames.length, onExit]);

  const handleAddSlideFrame = () => {
    const st = useCanvasStore.getState();
    const vp = useViewportStore.getState();
    const w = 800;
    const h = 480;
    const cx = -vp.scrollX + (window.innerWidth / 2) / vp.zoom - w / 2;
    const cy = -vp.scrollY + (window.innerHeight / 2) / vp.zoom - h / 2;
    const frame = createElement("frame", {
      x: Math.round(cx),
      y: Math.round(cy),
      width: w,
      height: h,
      text: `Slide ${frames.length + 1}`,
      pageId: activePageId,
    });
    st.setElements([...st.elements, frame], true);
    setIndex(frames.length);
  };

  if (!active) return null;

  return (
    <div className="pointer-events-auto fixed bottom-6 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs shadow-[var(--shadow-island)]">
      {frames.length > 0 ? (
        <>
          <button
            type="button"
            disabled={index <= 0}
            onClick={() => setIndex((i) => Math.max(0, i - 1))}
            className="rounded-full p-1 hover:bg-[var(--bg-muted)] disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="font-medium text-[var(--text-primary)]">
            Slide {index + 1} of {frames.length}: {frames[index]?.name ?? "Untitled"}
          </span>
          <button
            type="button"
            disabled={index >= frames.length - 1}
            onClick={() => setIndex((i) => Math.min(frames.length - 1, i + 1))}
            className="rounded-full p-1 hover:bg-[var(--bg-muted)] disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </>
      ) : (
        <>
          <span className="px-1 font-medium text-[var(--text-secondary)]">
            Presenting full canvas overview
          </span>
          <button
            type="button"
            onClick={handleAddSlideFrame}
            className="inline-flex items-center gap-1 rounded-full bg-[var(--accent)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)]"
          >
            <Frame className="h-3 w-3" />
            Create Slide Frame
          </button>
        </>
      )}
      <button
        type="button"
        onClick={onExit}
        aria-label="Exit presentation"
        className="ml-1 rounded-full p-1 text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
