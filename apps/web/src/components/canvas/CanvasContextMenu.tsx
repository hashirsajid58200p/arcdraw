"use client";

import React, { useEffect } from "react";
import {
  ClipboardPaste,
  Copy,
  Group,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Lock,
  Scissors,
  Trash2,
  Ungroup,
  Unlock,
} from "lucide-react";
import type { CanvasElement } from "@unamed/shared";
import { AiProviderIcon } from "@/components/brand";
import { copyPngBlobToClipboard, exportSceneToPngBlob } from "@/engine";
import { useCanvasStore } from "@/stores/canvasStore";
import { useUiStore } from "@/stores/uiStore";

export function CanvasContextMenu({
  position,
  onClose,
  onNotice,
  onOpenAi,
  onSceneCommitted,
}: {
  position: { x: number; y: number; sceneX: number; sceneY: number } | null;
  onClose: () => void;
  onNotice?: (msg: string) => void;
  onOpenAi?: () => void;
  onSceneCommitted?: (elements: CanvasElement[]) => void;
}) {
  const selectedIds = useCanvasStore((s) => s.selectedIds);
  const elements = useCanvasStore((s) => s.elements);
  const activePageId = useCanvasStore((s) => s.activePageId);
  const readOnly = useCanvasStore((s) => s.readOnly);

  useEffect(() => {
    if (!position) return;
    const onDown = () => onClose();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [position, onClose]);

  if (!position) return null;

  const st = useCanvasStore.getState();
  const activePageElements = elements.filter(
    (el) => !el.isDeleted && (el.pageId ?? "page-1") === activePageId,
  );
  const selectedElements = activePageElements.filter((el) => selectedIds.includes(el.id));
  const anySelectedLocked = selectedElements.some((el) => el.locked);
  const allSelectedLocked =
    selectedElements.length > 0 && selectedElements.every((el) => el.locked);
  const hasLockedOnPage = activePageElements.some((el) => el.locked);

  const run = (fn: () => void) => {
    fn();
    onSceneCommitted?.(useCanvasStore.getState().elements);
    onClose();
  };

  const maxX = typeof window !== "undefined" ? Math.max(12, window.innerWidth - 232) : position.x;
  const maxY = typeof window !== "undefined" ? Math.max(12, window.innerHeight - 360) : position.y;
  const clampedLeft = Math.min(Math.max(12, position.x), maxX);
  const clampedTop = Math.min(Math.max(12, position.y), maxY);

  const itemClass =
    "t-interactive flex h-8 w-full items-center justify-between gap-2 rounded-lg px-2.5 text-left text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)]";

  return (
    <div
      role="menu"
      onPointerDown={(e) => e.stopPropagation()}
      style={{ left: `${clampedLeft}px`, top: `${clampedTop}px` }}
      className="t-dropdown is-open fixed z-50 min-w-[216px] overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1 text-xs text-[var(--text-primary)] shadow-[var(--shadow-popover)]"
    >
      {!readOnly && selectedIds.length > 0 && (
        <>
          {!allSelectedLocked && (
            <button
              type="button"
              onClick={() =>
                run(() => {
                  st.copySelected();
                  st.deleteSelected();
                })
              }
              className={itemClass}
            >
              <span className="flex items-center gap-2">
                <Scissors className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                Cut
              </span>
              <kbd className="font-mono text-[10px] text-[var(--text-muted)]">⌘X</kbd>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              st.copySelected();
              onClose();
            }}
            className={itemClass}
          >
            <span className="flex items-center gap-2">
              <Copy className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
              Copy
            </span>
            <kbd className="font-mono text-[10px] text-[var(--text-muted)]">⌘C</kbd>
          </button>
          <button
            type="button"
            onClick={() => run(() => st.duplicateSelected())}
            className={itemClass}
          >
            <span className="flex items-center gap-2">
              <Copy className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
              Duplicate
            </span>
            <kbd className="font-mono text-[10px] text-[var(--text-muted)]">⌘D</kbd>
          </button>
          <button
            type="button"
            onClick={() => run(() => st.toggleLockSelected())}
            className={itemClass}
          >
            <span className="flex items-center gap-2">
              {anySelectedLocked ? (
                <Unlock className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
              ) : (
                <Lock className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
              )}
              {anySelectedLocked ? "Unlock" : "Lock"}
            </span>
            <kbd className="font-mono text-[10px] text-[var(--text-muted)]">⌘⇧L</kbd>
          </button>
          {!allSelectedLocked && (
            <>
              <div className="-mx-1 my-1 h-px bg-[var(--border-subtle)]" />
              {selectedIds.length >= 2 && (
                <button
                  type="button"
                  onClick={() => run(() => st.groupSelected())}
                  className={itemClass}
                >
                  <span className="flex items-center gap-2">
                    <Group className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                    Group
                  </span>
                  <kbd className="font-mono text-[10px] text-[var(--text-muted)]">⌘G</kbd>
                </button>
              )}
              {selectedElements.some((el) => el.groupIds.length > 0 && !el.locked) && (
                <button
                  type="button"
                  onClick={() => run(() => st.ungroupSelected())}
                  className={itemClass}
                >
                  <span className="flex items-center gap-2">
                    <Ungroup className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                    Ungroup
                  </span>
                  <kbd className="font-mono text-[10px] text-[var(--text-muted)]">⌘⇧G</kbd>
                </button>
              )}
              <button
                type="button"
                onClick={() => run(() => st.reorderSelectedZIndex("front"))}
                className={itemClass}
              >
                <span className="flex items-center gap-2">
                  <Layers className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                  Bring to Front
                </span>
              </button>
              <button
                type="button"
                onClick={() => run(() => st.reorderSelectedZIndex("back"))}
                className={itemClass}
              >
                <span className="flex items-center gap-2">
                  <Layers className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                  Send to Back
                </span>
              </button>
              {selectedIds.length >= 2 && (
                <button
                  type="button"
                  onClick={() => run(() => st.tidySelectionOrPage())}
                  className="t-interactive flex h-8 w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs font-medium text-[var(--text-accent)] hover:bg-[var(--bg-active-tool)]"
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  Auto-Tidy Selection
                </button>
              )}
            </>
          )}
          <div className="-mx-1 my-1 h-px bg-[var(--border-subtle)]" />
          <button
            type="button"
            onClick={() => {
              onOpenAi?.();
              onClose();
            }}
            className="t-interactive flex h-8 w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-active-tool)]"
          >
            <AiProviderIcon provider="arcdraw" className="h-3.5 w-3.5" />
            Ask AI about Selection
          </button>
          {!allSelectedLocked && (
            <button
              type="button"
              onClick={() => run(() => st.deleteSelected())}
              className="t-interactive flex h-8 w-full items-center justify-between gap-2 rounded-lg px-2.5 text-left text-xs font-medium text-red-500 hover:bg-red-500/10"
            >
              <span className="flex items-center gap-2">
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </span>
              <kbd className="font-mono text-[10px]">Del</kbd>
            </button>
          )}
          <div className="-mx-1 my-1 h-px bg-[var(--border-subtle)]" />
        </>
      )}

      {!readOnly && selectedIds.length === 0 && hasLockedOnPage && (
        <>
          <button
            type="button"
            onClick={() => run(() => st.unlockAllOnActivePage())}
            className={itemClass}
          >
            <span className="flex items-center gap-2">
              <Unlock className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
              Unlock all elements
            </span>
          </button>
          <div className="-mx-1 my-1 h-px bg-[var(--border-subtle)]" />
        </>
      )}

      {!readOnly && st.copiedElements.length > 0 && (
        <button
          type="button"
          onClick={() => run(() => st.pasteCopied())}
          className={itemClass}
        >
          <span className="flex items-center gap-2">
            <ClipboardPaste className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
            Paste
          </span>
          <kbd className="font-mono text-[10px] text-[var(--text-muted)]">⌘V</kbd>
        </button>
      )}

      <button
        type="button"
        onClick={async () => {
          const blob = await exportSceneToPngBlob({
            elements: st.elements,
            selectedIds: st.selectedIds,
            onlySelection: st.selectedIds.length > 0,
            scale: 2,
            theme: useUiStore.getState().theme,
          });
          const ok = await copyPngBlobToClipboard(blob);
          onNotice?.(ok ? "Copied PNG to clipboard" : "PNG ready");
          onClose();
        }}
        className={itemClass}
      >
        <span className="flex items-center gap-2">
          <ImageIcon className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
          Copy as PNG
        </span>
      </button>
    </div>
  );
}
