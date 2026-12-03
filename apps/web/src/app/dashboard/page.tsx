"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LayoutGrid, List, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { WorkspaceShell } from "@/components/dashboard/WorkspaceShell";
import { exportSceneToSvgString } from "@/engine";
import { localDraftCache, type BoardDraftRecord } from "@/lib/draftCache";
import { useUiStore } from "@/stores/uiStore";

export default function DashboardPage() {
  const router = useRouter();
  const theme = useUiStore((s) => s.theme);

  const [drafts, setDrafts] = useState<BoardDraftRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameTitle, setRenameTitle] = useState("");

  const loadBoards = useCallback(async () => {
    setLoading(true);
    try {
      const all = await localDraftCache.listAllDrafts();
      setDrafts(all);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBoards();
  }, [loadBoards]);

  const filtered = drafts.filter((d) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    const title = (d.title || "Untitled Board").toLowerCase();
    return title.includes(q) || d.boardId.toLowerCase().includes(q);
  });

  const handleNewBoard = () => {
    const freshId = `local-${crypto.randomUUID().slice(0, 8)}`;
    router.push(`/board?id=${encodeURIComponent(freshId)}`);
  };

  const handleCommitRename = async (draft: BoardDraftRecord) => {
    const nextTitle = renameTitle.trim() || "Untitled Board";
    setRenamingId(null);
    await localDraftCache.saveFullDraft(draft.boardId, { title: nextTitle });
    await loadBoards();
  };

  const handleDelete = async (boardId: string) => {
    await localDraftCache.deleteDraft(boardId);
    await loadBoards();
  };

  return (
    <WorkspaceShell>
      <header className="flex min-h-14 flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-2 lg:h-14 lg:py-0">
        <div className="flex items-center gap-2.5">
          <h1 className="text-sm font-semibold">Saved Boards</h1>
          <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2 py-0.5 text-[11px] font-medium tabular-nums text-[var(--text-muted)]">
            {filtered.length}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
            <Input
              controlSize="sm"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search boards..."
              className="w-48 pl-8"
            />
          </div>

          <div className="flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-0.5">
            <button
              type="button"
              aria-label="Grid view"
              onClick={() => setViewMode("grid")}
              className={`rounded-md p-1 ${
                viewMode === "grid" ? "bg-[var(--bg-surface)] shadow-2xs" : "text-[var(--text-muted)]"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label="List view"
              onClick={() => setViewMode("list")}
              className={`rounded-md p-1 ${
                viewMode === "list" ? "bg-[var(--bg-surface)] shadow-2xs" : "text-[var(--text-muted)]"
              }`}
            >
              <List className="h-3.5 w-3.5" />
            </button>
          </div>

          <Button size="sm" onClick={handleNewBoard}>
            <Plus className="h-3.5 w-3.5" />
            New Board
          </Button>
        </div>
      </header>

      <main className="flex-1 p-6">
        {loading ? (
          <p className="text-xs text-[var(--text-muted)]">Loading boards...</p>
        ) : filtered.length === 0 ? (
          <div className="mx-auto mt-12 max-w-md rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-8 text-center">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              No saved boards yet
            </h2>
            <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
              Boards you draw in your browser appear here automatically.
            </p>
            <div className="mt-5 flex justify-center gap-2">
              <Link href="/board?id=sandbox">
                <Button size="sm">Start drawing</Button>
              </Link>
              <Link href="/templates">
                <Button size="sm" variant="outline">
                  Templates
                </Button>
              </Link>
            </div>
          </div>
        ) : viewMode === "grid" ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((draft) => {
              const visibleEls = (draft.elements ?? []).filter((e) => !e.isDeleted);
              const svg =
                visibleEls.length > 0
                  ? exportSceneToSvgString({
                      elements: visibleEls,
                      theme,
                      transparentBackground: true,
                      padding: 16,
                    })
                  : null;
              const thumbUrl = svg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` : null;

              return (
                <div
                  key={draft.boardId}
                  className="t-interactive group flex flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] hover:shadow-[var(--shadow-island)]"
                >
                  <Link
                    href={`/board?id=${encodeURIComponent(draft.boardId)}`}
                    className="flex h-40 items-center justify-center overflow-hidden border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4"
                  >
                    {thumbUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={thumbUrl}
                        alt={draft.title || "Untitled Board"}
                        className="max-h-full max-w-full object-contain transition-transform duration-200 group-hover:scale-[1.02]"
                      />
                    ) : (
                      <span className="text-xs text-[var(--text-muted)]">Blank board</span>
                    )}
                  </Link>

                  <div className="flex items-center justify-between gap-2 p-4">
                    <div className="min-w-0 flex-1">
                      {renamingId === draft.boardId ? (
                        <input
                          autoFocus
                          value={renameTitle}
                          onChange={(e) => setRenameTitle(e.target.value)}
                          onBlur={() => void handleCommitRename(draft)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") void handleCommitRename(draft);
                            if (e.key === "Escape") setRenamingId(null);
                          }}
                          className="h-7 w-full rounded-md border border-[var(--accent)] bg-[var(--bg-app)] px-2 text-xs font-medium outline-none"
                        />
                      ) : (
                        <Link
                          href={`/board?id=${encodeURIComponent(draft.boardId)}`}
                          className="block truncate text-sm font-semibold text-[var(--text-primary)] hover:text-[var(--text-accent)]"
                        >
                          {draft.title || "Untitled Board"}
                        </Link>
                      )}
                      <p className="mt-0.5 text-[11px] tabular-nums text-[var(--text-muted)]">
                        {visibleEls.length} items · {new Date(draft.updatedAt).toLocaleDateString()}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        title="Rename"
                        onClick={() => {
                          setRenamingId(draft.boardId);
                          setRenameTitle(draft.title || "Untitled Board");
                        }}
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Delete"
                        onClick={() => void handleDelete(draft.boardId)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-red-500/10 hover:text-red-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            {filtered.map((draft) => {
              const visibleEls = (draft.elements ?? []).filter((e) => !e.isDeleted);
              return (
                <div
                  key={draft.boardId}
                  className="flex items-center justify-between gap-4 px-4 py-3 text-xs"
                >
                  <Link
                    href={`/board?id=${encodeURIComponent(draft.boardId)}`}
                    className="min-w-0 flex-1 truncate font-semibold text-[var(--text-primary)] hover:text-[var(--text-accent)]"
                  >
                    {draft.title || "Untitled Board"}
                  </Link>
                  <span className="tabular-nums text-[var(--text-muted)]">
                    {visibleEls.length} items
                  </span>
                  <span className="hidden tabular-nums text-[var(--text-muted)] sm:inline">
                    {new Date(draft.updatedAt).toLocaleString()}
                  </span>
                  <button
                    type="button"
                    title="Delete"
                    onClick={() => void handleDelete(draft.boardId)}
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-red-500/10 hover:text-red-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </WorkspaceShell>
  );
}
