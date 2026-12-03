"use client";

import React, { useEffect, useRef } from "react";
import { HelpCircle, Map as MapIcon } from "lucide-react";
import { getCommonBounds, getElementBounds } from "@/engine";
import { useCanvasStore } from "@/stores/canvasStore";
import { useViewportStore } from "@/stores/viewportStore";
import { useUiStore } from "@/stores/uiStore";
import type { SyncStatus } from "@/lib/collabClient";

export function CanvasMinimap({
  syncStatus = "local",
  readOnly = false,
  onOpenShortcuts,
}: {
  syncStatus?: SyncStatus;
  readOnly?: boolean;
  onOpenShortcuts: () => void;
}) {
  const minimapOpen = useUiStore((s) => s.minimapOpen);
  const setMinimapOpen = useUiStore((s) => s.setMinimapOpen);
  const theme = useUiStore((s) => s.theme);
  const elements = useCanvasStore((s) => s.elements);
  const viewport = useViewportStore();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!minimapOpen || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = 180;
    const h = 116;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = theme === "dark" ? "#000000" : "#FFFFFF";
    ctx.fillRect(0, 0, w, h);

    const active = elements.filter((e) => !e.isDeleted);
    const bounds = getCommonBounds(active) ?? {
      minX: 0,
      minY: 0,
      maxX: 1000,
      maxY: 700,
      width: 1000,
      height: 700,
    };

    const pad = 120;
    const worldW = Math.max(400, bounds.width + pad * 2);
    const worldH = Math.max(300, bounds.height + pad * 2);
    const scale = Math.min(w / worldW, h / worldH);
    const ox = -bounds.minX + pad;
    const oy = -bounds.minY + pad;

    ctx.fillStyle = theme === "dark" ? "#52525B" : "#CBD5E1";
    for (const el of active) {
      const b = getElementBounds(el);
      ctx.fillRect(
        (b.minX + ox) * scale,
        (b.minY + oy) * scale,
        Math.max(2, b.width * scale),
        Math.max(2, b.height * scale),
      );
    }

    // Current viewport frame
    const winW = typeof window !== "undefined" ? window.innerWidth : 1280;
    const winH = typeof window !== "undefined" ? window.innerHeight : 800;
    const vpX = (-viewport.scrollX + ox) * scale;
    const vpY = (-viewport.scrollY + oy) * scale;
    const vpW = (winW / viewport.zoom) * scale;
    const vpH = (winH / viewport.zoom) * scale;

    ctx.strokeStyle = "#EB9B16";
    ctx.fillStyle = "rgba(235, 155, 22, 0.14)";
    ctx.lineWidth = 1.5;
    ctx.fillRect(vpX, vpY, vpW, vpH);
    ctx.strokeRect(vpX, vpY, vpW, vpH);
  }, [minimapOpen, elements, viewport, theme]);

  const isSavingOk =
    !readOnly &&
    (syncStatus === "local" || syncStatus === "saved" || syncStatus === "syncing");
  const isActivelySyncing = !readOnly && syncStatus === "syncing";
  const saveLabel = readOnly
    ? "Not saving (watch only)"
    : syncStatus === "offline"
      ? "Not saving — offline"
      : syncStatus === "connecting"
        ? "Not saving — connecting..."
        : syncStatus === "syncing"
          ? "Saving changes..."
          : syncStatus === "saved"
            ? "Saving live"
            : "Saving on this device";

  return (
    <div className="pointer-events-auto flex shrink-0 flex-col items-end gap-2">
      {minimapOpen && (
        <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 shadow-[var(--shadow-island)]">
          <canvas ref={canvasRef} width={180} height={116} className="block rounded-lg" />
        </div>
      )}

      <div
        data-testid="canvas-minimap-controls"
        className="flex items-center gap-0.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 shadow-[var(--shadow-island)]"
      >
        <button
          type="button"
          title="Toggle Minimap"
          onClick={(e) => {
            e.currentTarget.blur();
            setMinimapOpen(!minimapOpen);
          }}
          className={`t-interactive flex h-8 w-8 items-center justify-center rounded-lg ${
            minimapOpen
              ? "bg-[var(--bg-active-tool)] text-[var(--text-accent)]"
              : "text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
          }`}
        >
          <MapIcon className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          data-testid="save-status-indicator"
          title={saveLabel}
          aria-label={saveLabel}
          onClick={(e) => e.currentTarget.blur()}
          className="t-interactive flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
        >
          <span
            className={`h-2.5 w-2.5 rounded-full ${
              isSavingOk
                ? isActivelySyncing
                  ? "animate-pulse bg-emerald-500 ring-2 ring-emerald-500/30"
                  : "bg-emerald-500 ring-2 ring-emerald-500/25"
                : "bg-amber-500 ring-2 ring-amber-500/25"
            }`}
          />
        </button>
        <button
          type="button"
          title="Keyboard Shortcuts (?)"
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenShortcuts();
          }}
          className="t-interactive flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
        >
          <HelpCircle className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
