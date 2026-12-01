"use client";

import React, { useState } from "react";
import { Layers, Plus, X } from "lucide-react";
import type { ScenePageMeta } from "@unamed/shared";
import { useCanvasStore } from "@/stores/canvasStore";

export function PageTabsBar({
  onPagesChanged,
}: {
  onPagesChanged?: (pages: ScenePageMeta[]) => void;
}) {
  const pages = useCanvasStore((s) => s.pages);
  const activePageId = useCanvasStore((s) => s.activePageId);
  const readOnly = useCanvasStore((s) => s.readOnly);
  const setActivePageId = useCanvasStore((s) => s.setActivePageId);
  const addPage = useCanvasStore((s) => s.addPage);
  const renamePage = useCanvasStore((s) => s.renamePage);
  const deletePage = useCanvasStore((s) => s.deletePage);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");

  return (
    <div
      data-testid="page-tabs-bar"
      className="pointer-events-auto flex max-w-[260px] items-center gap-1 overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 text-[11px] shadow-[var(--shadow-island)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <Layers className="ml-1.5 h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
      {pages.map((p) => {
        const active = p.id === activePageId;
        if (editingId === p.id && !readOnly) {
          return (
            <form
              key={p.id}
              onSubmit={(e) => {
                e.preventDefault();
                renamePage(p.id, draftName);
                setEditingId(null);
                onPagesChanged?.(useCanvasStore.getState().pages);
              }}
            >
              <input
                autoFocus
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                onBlur={() => {
                  renamePage(p.id, draftName);
                  setEditingId(null);
                  onPagesChanged?.(useCanvasStore.getState().pages);
                }}
                className="w-20 rounded border border-[var(--accent)] bg-[var(--bg-app)] px-1.5 py-0.5 text-[11px] outline-none"
              />
            </form>
          );
        }

        return (
          <div
            key={p.id}
            className={`group flex shrink-0 items-center gap-1 rounded-lg px-2 py-0.5 font-medium transition ${
              active
                ? "bg-[var(--bg-active-tool)] text-[var(--accent)]"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
            }`}
          >
            <button
              type="button"
              onClick={() => setActivePageId(p.id)}
              onDoubleClick={() => {
                if (!readOnly) {
                  setEditingId(p.id);
                  setDraftName(p.name);
                }
              }}
              className="flex h-8 max-w-[92px] items-center truncate px-0.5"
              title="Double-click to rename"
            >
              {p.name}
            </button>
            {!readOnly && pages.length > 1 && (
              <button
                type="button"
                aria-label={`Delete ${p.name}`}
                onClick={() => {
                  deletePage(p.id);
                  onPagesChanged?.(useCanvasStore.getState().pages);
                }}
                className="opacity-0 transition group-hover:opacity-100 hover:text-red-500"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        );
      })}

      {!readOnly && (
        <button
          type="button"
          title="Add Page"
          data-testid="add-page-btn"
          onClick={() => {
            const added = addPage();
            if (added) {
              onPagesChanged?.(useCanvasStore.getState().pages);
            }
          }}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
        >
          <Plus className="h-3 w-3" />
        </button>
      )}
    </div>
  );
}
