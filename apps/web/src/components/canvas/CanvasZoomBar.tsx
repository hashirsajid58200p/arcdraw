"use client";

import React from "react";
import { Maximize2, Minus, Plus } from "lucide-react";
import { getCommonBounds, zoomAtPoint, zoomToFitBounds } from "@/engine";
import { useCanvasStore } from "@/stores/canvasStore";
import { useViewportStore } from "@/stores/viewportStore";

export function CanvasZoomBar() {
  const zoom = useViewportStore((s) => s.zoom);

  const handleZoomStep = (factor: number) => {
    const vp = useViewportStore.getState();
    const cx = typeof window !== "undefined" ? window.innerWidth / 2 : 640;
    const cy = typeof window !== "undefined" ? window.innerHeight / 2 : 400;
    useViewportStore.getState().setViewport(zoomAtPoint(vp, cx, cy, vp.zoom * factor));
  };

  const handleZoomFit = () => {
    const els = useCanvasStore.getState().elements.filter((e) => !e.isDeleted);
    const bounds = getCommonBounds(els);
    if (!bounds || typeof window === "undefined") {
      useViewportStore.getState().resetViewport();
      return;
    }
    useViewportStore
      .getState()
      .setViewport(zoomToFitBounds(bounds, window.innerWidth, window.innerHeight, 96));
  };

  return (
    <div
      data-testid="canvas-zoom-bar"
      className="pointer-events-auto flex shrink-0 items-center gap-0.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 text-xs shadow-[var(--shadow-island)]"
    >
      <button
        type="button"
        title="Zoom out"
        onClick={(e) => {
          e.currentTarget.blur();
          handleZoomStep(0.85);
        }}
        className="t-interactive flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
      >
        <Minus className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        title="Reset zoom to 100%"
        onClick={(e) => {
          e.currentTarget.blur();
          useViewportStore.getState().resetViewport();
        }}
        className="t-interactive flex h-8 min-w-[44px] items-center justify-center rounded-lg px-1.5 text-[11px] font-medium tabular-nums text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
      >
        {Math.round(zoom * 100)}%
      </button>
      <button
        type="button"
        title="Zoom in"
        onClick={(e) => {
          e.currentTarget.blur();
          handleZoomStep(1.18);
        }}
        className="t-interactive flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        title="Zoom to fit content"
        onClick={(e) => {
          e.currentTarget.blur();
          handleZoomFit();
        }}
        className="t-interactive flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
      >
        <Maximize2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
