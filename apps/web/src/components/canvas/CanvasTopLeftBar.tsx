"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Download,
  GitBranch,
  Grid,
  History,
  Home,
  Keyboard,
  LayoutTemplate,
  Menu,
  Moon,
  Redo2,
  Sun,
  Undo2,
} from "lucide-react";
import type { CanvasElement } from "@unamed/shared";
import { BrandLogo } from "@/components/brand";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useCanvasStore } from "@/stores/canvasStore";
import { useUiStore } from "@/stores/uiStore";
import { apiClient } from "@/lib/apiClient";
import { localDraftCache } from "@/lib/draftCache";

export function CanvasTopLeftBar({
  boardId,
  onOpenExport,
  onOpenDiagrams,
  onOpenVersions,
  onOpenShortcuts,
  onOpenCommandPalette,
  onSceneCommitted,
}: {
  boardId: string;
  onOpenExport: () => void;
  onOpenDiagrams: () => void;
  onOpenVersions: () => void;
  onOpenShortcuts: () => void;
  onOpenCommandPalette: () => void;
  onSceneCommitted?: (elements: CanvasElement[]) => void;
}) {
  const boardTitle = useCanvasStore((s) => s.boardTitle);
  const readOnly = useCanvasStore((s) => s.readOnly);
  const canUndo = useCanvasStore((s) => s.canUndo);
  const canRedo = useCanvasStore((s) => s.canRedo);
  const undo = useCanvasStore((s) => s.undo);
  const redo = useCanvasStore((s) => s.redo);
  const gridEnabled = useCanvasStore((s) => s.appState.gridEnabled);
  const updateAppState = useCanvasStore((s) => s.updateAppState);
  const setBoardMeta = useCanvasStore((s) => s.setBoardMeta);
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);

  const [editingTitle, setEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState(boardTitle);

  const commitTitle = async () => {
    setEditingTitle(false);
    const next = draftTitle.trim() || "Untitled Board";
    if (next === boardTitle) return;
    setBoardMeta({ boardId, boardTitle: next });
    void localDraftCache.saveFullDraft(boardId, { title: next });
    if (boardId === "sandbox" || boardId.startsWith("local-") || boardId.startsWith("live-")) return;
    try {
      await apiClient.updateBoard(boardId, { title: next });
    } catch {
      // Ignore offline/guest rename
    }
  };

  return (
    <div className="pointer-events-auto flex shrink-0 items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 pr-2 shadow-[var(--shadow-island)]">
      <Link
        href="/"
        data-testid="canvas-home-link"
        title="Back to Arcdraw Home"
        className="t-interactive flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[var(--bg-muted)]"
      >
        <BrandLogo size={18} showWordmark={false} />
      </Link>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            data-testid="canvas-main-menu-btn"
            className="t-interactive flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
            aria-label="Board menu"
          >
            <Menu className="h-4 w-4" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuLabel>Workspace</DropdownMenuLabel>
          <DropdownMenuItem asChild>
            <Link href="/" className="flex items-center gap-2">
              <Home className="h-3.5 w-3.5" />
              Arcdraw Home
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/dashboard" className="flex items-center gap-2">
              <ArrowLeft className="h-3.5 w-3.5" />
              Dashboard
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/templates" className="flex items-center gap-2">
              <LayoutTemplate className="h-3.5 w-3.5" />
              Templates
            </Link>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={onOpenCommandPalette}>
            <span className="flex-1">Command Palette</span>
            <kbd className="font-mono text-[10px] text-[var(--text-muted)]">⌘K</kbd>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={onOpenExport}>
            <Download className="h-3.5 w-3.5" />
            Export / Import...
          </DropdownMenuItem>
          {!readOnly && (
            <>
              <DropdownMenuItem onClick={onOpenDiagrams}>
                <GitBranch className="h-3.5 w-3.5" />
                Mermaid / Markdown...
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onOpenVersions} data-testid="menu-versions-btn">
                <History className="h-3.5 w-3.5" />
                Version History
              </DropdownMenuItem>
            </>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => updateAppState({ gridEnabled: !gridEnabled })}>
            <Grid className="h-3.5 w-3.5" />
            {gridEnabled ? "Hide Grid" : "Show Grid"}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setTheme(theme === "light" ? "dark" : "light")}>
            {theme === "light" ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
            {theme === "light" ? "Dark Mode" : "Light Mode"}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={onOpenShortcuts}>
            <Keyboard className="h-3.5 w-3.5" />
            Keyboard Shortcuts
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <div className="h-4 w-px bg-[var(--border-subtle)]" />

      {editingTitle && !readOnly ? (
        <input
          autoFocus
          value={draftTitle}
          onChange={(e) => setDraftTitle(e.target.value)}
          onBlur={commitTitle}
          onKeyDown={(e) => {
            if (e.key === "Enter") void commitTitle();
            if (e.key === "Escape") setEditingTitle(false);
          }}
          className="h-6 w-40 rounded-md border border-[var(--accent)] bg-[var(--bg-app)] px-2 text-xs font-medium text-[var(--text-primary)] outline-none"
        />
      ) : (
        <button
          type="button"
          onClick={() => {
            if (!readOnly) {
              setDraftTitle(boardTitle);
              setEditingTitle(true);
            }
          }}
          className="max-w-[180px] truncate rounded-md px-2 py-1 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
          title={readOnly ? boardTitle : "Click to rename board"}
        >
          {boardTitle}
        </button>
      )}

      {readOnly ? (
        <span
          data-testid="readonly-badge"
          className="rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-300"
        >
          Watch only
        </span>
      ) : (
        <>
          <div className="mx-0.5 h-4 w-px bg-[var(--border-subtle)]" />
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              title="Undo (⌘Z)"
              aria-label="Undo"
              disabled={!canUndo}
              onClick={(e) => {
                e.currentTarget.blur();
                undo();
                onSceneCommitted?.(useCanvasStore.getState().elements);
              }}
              className="t-interactive flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)] disabled:opacity-35"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Redo (⌘⇧Z)"
              aria-label="Redo"
              disabled={!canRedo}
              onClick={(e) => {
                e.currentTarget.blur();
                redo();
                onSceneCommitted?.(useCanvasStore.getState().elements);
              }}
              className="t-interactive flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)] disabled:opacity-35"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </>
      )}
    </div>
  );
}
