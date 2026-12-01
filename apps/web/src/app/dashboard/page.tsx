"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Copy,
  Folder,
  FolderInput,
  Globe,
  LayoutGrid,
  List,
  Lock,
  MoreHorizontal,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Star,
  Trash2,
} from "lucide-react";
import type { BoardSummaryDto, FolderDto } from "@unamed/shared";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectTriggerButton } from "@/components/ui/select-trigger";
import { WorkspaceShell, type DashboardFilter } from "@/components/dashboard/WorkspaceShell";
import { apiClient } from "@/lib/apiClient";
import { useAuth } from "@/lib/useAuth";

export default function DashboardPage() {
  const router = useRouter();
  const { session, loading: authLoading } = useAuth();

  const [workspaceId, setWorkspaceId] = useState<string>("");
  const [folders, setFolders] = useState<FolderDto[]>([]);
  const [filter, setFilter] = useState<DashboardFilter>("all");
  const [folderId, setFolderId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [sortBy, setSortBy] = useState<"updated" | "title">("updated");
  const [boards, setBoards] = useState<BoardSummaryDto[]>([]);
  const [renamingBoardId, setRenamingBoardId] = useState<string | null>(null);
  const [renameTitle, setRenameTitle] = useState("");
  const [loading, setLoading] = useState(false);

  const loadBoards = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    try {
      const res = await apiClient.listBoards({
        workspaceId: workspaceId || undefined,
        filter,
        folderId: folderId ?? undefined,
        q: searchQuery.trim() || undefined,
      });
      setBoards(res.boards);
    } catch {
      setBoards([]);
    } finally {
      setLoading(false);
    }
  }, [session, workspaceId, filter, folderId, searchQuery]);

  useEffect(() => {
    void loadBoards();
  }, [loadBoards]);

  const sortedBoards = [...boards].sort((a, b) =>
    sortBy === "title"
      ? a.title.localeCompare(b.title)
      : b.updatedAt.localeCompare(a.updatedAt),
  );

  const handleToggleStar = async (b: BoardSummaryDto) => {
    await apiClient.updateBoard(b.id, { isStarred: !b.isStarred });
    await loadBoards();
  };

  const handleDuplicate = async (b: BoardSummaryDto) => {
    await apiClient.duplicateBoard(b.id);
    await loadBoards();
  };

  const handleTrashOrRestore = async (b: BoardSummaryDto, restore: boolean) => {
    await apiClient.updateBoard(b.id, { isTrashed: !restore });
    await loadBoards();
  };

  const handlePermanentDelete = async (b: BoardSummaryDto) => {
    await apiClient.deleteBoard(b.id, false);
    await loadBoards();
  };

  const handleRenameBoard = async (boardId: string) => {
    const trimmed = renameTitle.trim();
    setRenamingBoardId(null);
    if (!trimmed) return;
    await apiClient.updateBoard(boardId, { title: trimmed });
    await loadBoards();
  };

  const handleMoveToFolder = async (boardId: string, nextFolderId: string | null) => {
    await apiClient.updateBoard(boardId, { folderId: nextFolderId });
    await loadBoards();
  };

  const handleCreateQuick = async () => {
    if (!session) {
      router.push("/login?next=/dashboard");
      return;
    }
    const res = await apiClient.createBoard({
      workspaceId: workspaceId || undefined,
      folderId,
      title: "Untitled Board",
    });
    router.push(`/board?id=${encodeURIComponent(res.board.id)}`);
  };

  return (
    <WorkspaceShell
      activeFilter={filter}
      activeFolderId={folderId}
      onSelectFilter={(f) => {
        setFolderId(null);
        setFilter(f);
      }}
      onSelectFolder={setFolderId}
      onWorkspaceChange={(wsId) => {
        setFolderId(null);
        setWorkspaceId(wsId);
      }}
      onFoldersLoaded={setFolders}
      onBoardCreated={loadBoards}
    >
      {/* Top header locked at h-14 (56px) matching WorkspaceShell sidebar */}
      <header className="flex h-14 items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6">
        <div className="flex items-center gap-3">
          <h1 className="text-sm font-semibold capitalize">
            {folderId ? "Folder Boards" : `${filter} Boards`}
          </h1>
          <span className="rounded-full border border-[var(--border-subtle)] px-2 py-0.5 text-[11px] font-medium tabular-nums text-[var(--text-muted)]">
            {sortedBoards.length}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative hidden sm:block">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
            <Input
              controlSize="sm"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter boards..."
              className="w-48 pl-8"
            />
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <SelectTriggerButton controlSize="sm" className="w-36" data-testid="dashboard-sort-trigger">
                {sortBy === "updated" ? "Last updated" : "Title A–Z"}
              </SelectTriggerButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-0 w-44">
              <DropdownMenuItem onClick={() => setSortBy("updated")} className="justify-between">
                <span>Last updated</span>
                {sortBy === "updated" && <Check className="h-3.5 w-3.5 text-[var(--text-accent)]" />}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setSortBy("title")} className="justify-between">
                <span>Title A–Z</span>
                {sortBy === "title" && <Check className="h-3.5 w-3.5 text-[var(--text-accent)]" />}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <div
            data-testid="dashboard-view-toggle"
            className="flex h-8 items-center gap-0.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-0.5"
          >
            <button
              type="button"
              aria-label="Grid view"
              onClick={() => setViewMode("grid")}
              className={`flex h-7 w-7 items-center justify-center rounded-md transition-colors ${
                viewMode === "grid"
                  ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xs"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label="List view"
              onClick={() => setViewMode("list")}
              className={`flex h-7 w-7 items-center justify-center rounded-md transition-colors ${
                viewMode === "list"
                  ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xs"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              <List className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 p-6">
        {!authLoading && !session ? (
          <div className="mx-auto mt-10 max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-7 text-center shadow-[var(--shadow-island)]">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-app)] text-[var(--text-accent)] shadow-2xs">
              <Lock className="h-6 w-6" />
            </div>
            <h2 className="text-base font-semibold">Sign in to view your workspace</h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Sign in with Email, Google, or GitHub to access your 30-day persistent boards,
              folders, and real-time multiplayer rooms.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <Link href="/login">
                <Button size="sm">Sign In / Sign Up</Button>
              </Link>
              <Link href="/board?id=sandbox">
                <Button size="sm" variant="outline">
                  Offline Sandbox
                </Button>
              </Link>
            </div>
          </div>
        ) : loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-52 animate-pulse rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
              />
            ))}
          </div>
        ) : sortedBoards.length === 0 ? (
          <div className="mx-auto mt-10 max-w-md rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-8 text-center">
            <div className="mb-4 flex justify-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-app)] text-[var(--text-accent)] shadow-2xs">
                {filter === "trash" ? (
                  <Trash2 className="h-6 w-6 text-[var(--text-muted)]" />
                ) : filter === "starred" ? (
                  <Star className="h-6 w-6 text-amber-500" />
                ) : (
                  <LayoutGrid className="h-6 w-6" />
                )}
              </div>
            </div>
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              {filter === "trash"
                ? "Trash is empty"
                : filter === "starred"
                  ? "No starred boards yet"
                  : searchQuery.trim()
                    ? "No matching boards found"
                    : "No boards in this view"}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
              {filter === "trash"
                ? "Deleted boards stay here until you restore or permanently remove them."
                : filter === "starred"
                  ? "Star important boards from your grid or list to keep them pinned here."
                  : "Create a blank whiteboard or start from a curated blueprint."}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {filter === "trash" || filter === "starred" ? (
                <Button size="sm" variant="outline" onClick={() => setFilter("all")}>
                  View All Boards
                </Button>
              ) : (
                <>
                  <Button size="sm" onClick={handleCreateQuick}>
                    <Plus className="h-3.5 w-3.5" />
                    New Board
                  </Button>
                  <Link href="/templates">
                    <Button size="sm" variant="outline">
                      Browse Templates
                    </Button>
                  </Link>
                </>
              )}
            </div>
          </div>
        ) : (() => {
          const renderBoardActions = (board: BoardSummaryDto) => (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label={`Actions for ${board.title}`}
                  className="t-interactive flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
                >
                  <MoreHorizontal className="h-3.5 w-3.5" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onClick={() => {
                    setRenamingBoardId(board.id);
                    setRenameTitle(board.title);
                  }}
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Rename
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleDuplicate(board)}>
                  <Copy className="h-3.5 w-3.5" />
                  Duplicate
                </DropdownMenuItem>
                {folders.length > 0 && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuLabel className="flex items-center gap-1.5 text-[10px] text-[var(--text-muted)]">
                      <FolderInput className="h-3 w-3" />
                      Move to Folder
                    </DropdownMenuLabel>
                    <DropdownMenuItem onClick={() => handleMoveToFolder(board.id, null)}>
                      No Folder
                    </DropdownMenuItem>
                    {folders.map((f) => (
                      <DropdownMenuItem
                        key={f.id}
                        onClick={() => handleMoveToFolder(board.id, f.id)}
                      >
                        {f.name}
                      </DropdownMenuItem>
                    ))}
                  </>
                )}
                <DropdownMenuSeparator />
                {board.isTrashed ? (
                  <>
                    <DropdownMenuItem onClick={() => handleTrashOrRestore(board, true)}>
                      <RotateCcw className="h-3.5 w-3.5" />
                      Restore
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => handlePermanentDelete(board)}
                      className="text-red-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete Permanently
                    </DropdownMenuItem>
                  </>
                ) : (
                  <DropdownMenuItem
                    onClick={() => handleTrashOrRestore(board, false)}
                    className="text-red-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Move to Trash
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          );

          if (viewMode === "grid") {
            return (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {sortedBoards.map((board) => (
                  <div
                    key={board.id}
                    data-testid={`board-card-${board.id}`}
                    className="t-interactive group flex flex-col overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] hover:shadow-[var(--shadow-island)]"
                  >
                    <Link
                      href={`/board?id=${encodeURIComponent(board.id)}`}
                      className="relative flex aspect-[16/10] items-center justify-center border-b border-[var(--border-subtle)] bg-[var(--bg-app)] p-3"
                    >
                      {board.thumbnailDataUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={board.thumbnailDataUrl}
                          alt={board.title}
                          className="max-h-full max-w-full rounded object-contain"
                        />
                      ) : (
                        <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden rounded-lg border border-dashed border-[var(--border-subtle)] bg-[radial-gradient(var(--border-strong)_1px,transparent_1px)] [background-size:12px_12px] text-[var(--text-muted)]">
                          <div className="flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 px-2.5 py-1.5 shadow-2xs">
                            <div className="h-2.5 w-2.5 rounded-xs border border-[var(--accent)] bg-[var(--bg-active-tool)]" />
                            <div className="h-px w-4 bg-[var(--border-strong)]" />
                            <div className="h-2.5 w-4 rounded-xs border border-[var(--border-strong)] bg-[var(--bg-app)]" />
                          </div>
                          <span className="mt-2 rounded-full bg-[var(--bg-surface)]/90 px-2 py-0.5 text-[10px] font-medium tabular-nums">
                            {board.elementCount} {board.elementCount === 1 ? "element" : "elements"}
                          </span>
                        </div>
                      )}
                    </Link>

                    <div className="flex items-center justify-between gap-2 p-3">
                      {renamingBoardId === board.id ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            void handleRenameBoard(board.id);
                          }}
                          className="min-w-0 flex-1"
                        >
                          <input
                            autoFocus
                            value={renameTitle}
                            onChange={(e) => setRenameTitle(e.target.value)}
                            onBlur={() => void handleRenameBoard(board.id)}
                            className="h-7 w-full rounded-md border border-[var(--accent)] bg-[var(--bg-app)] px-2 text-xs outline-none"
                          />
                        </form>
                      ) : (
                        <Link
                          href={`/board?id=${encodeURIComponent(board.id)}`}
                          className="min-w-0 flex-1"
                        >
                          <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                            {board.title}
                          </p>
                          <div className="mt-1 flex items-center gap-3 text-[10px] text-[var(--text-muted)]">
                            <span>{new Date(board.updatedAt).toLocaleDateString()}</span>
                            <span className="inline-flex items-center gap-1">
                              {board.accessLevel === "private" ? (
                                <Lock className="h-2.5 w-2.5" />
                              ) : (
                                <Globe className="h-2.5 w-2.5 text-[var(--text-accent)]" />
                              )}
                              {board.accessLevel === "private" ? "Private" : "Shared"}
                            </span>
                          </div>
                        </Link>
                      )}

                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => handleToggleStar(board)}
                          className="t-interactive flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-muted)]"
                          title={board.isStarred ? "Unstar" : "Star"}
                        >
                          <Star
                            className={`h-3.5 w-3.5 ${
                              board.isStarred ? "fill-amber-400 text-amber-400" : ""
                            }`}
                          />
                        </button>
                        {renderBoardActions(board)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            );
          }

          return (
            <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              {sortedBoards.map((board, idx) => {
                const folderObj = board.folderId ? folders.find((f) => f.id === board.folderId) : null;
                return (
                  <div
                    key={board.id}
                    data-testid={`board-row-${board.id}`}
                    className={`flex items-center justify-between gap-4 px-4 py-2.5 text-xs ${
                      idx > 0 ? "border-t border-[var(--border-subtle)]" : ""
                    } hover:bg-[var(--bg-app)]`}
                  >
                    {renamingBoardId === board.id ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void handleRenameBoard(board.id);
                        }}
                        className="max-w-xs flex-1"
                      >
                        <input
                          autoFocus
                          value={renameTitle}
                          onChange={(e) => setRenameTitle(e.target.value)}
                          onBlur={() => void handleRenameBoard(board.id)}
                          className="h-7 w-full rounded-md border border-[var(--accent)] bg-[var(--bg-app)] px-2 text-xs outline-none"
                        />
                      </form>
                    ) : (
                      <Link
                        href={`/board?id=${encodeURIComponent(board.id)}`}
                        className="flex min-w-0 flex-1 items-center gap-3"
                      >
                        <LayoutGrid className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                        <span className="truncate font-semibold text-[var(--text-primary)]">
                          {board.title}
                        </span>
                        {folderObj && (
                          <span className="hidden items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2 py-0.5 text-[10px] text-[var(--text-secondary)] sm:inline-flex">
                            <Folder className="h-2.5 w-2.5" />
                            {folderObj.name}
                          </span>
                        )}
                      </Link>
                    )}

                    <div className="flex items-center gap-3 text-[11px] text-[var(--text-muted)]">
                      <span className="hidden items-center gap-1 sm:inline-flex">
                        {board.accessLevel === "private" ? (
                          <Lock className="h-3 w-3" />
                        ) : (
                          <Globe className="h-3 w-3 text-[var(--text-accent)]" />
                        )}
                        {board.accessLevel === "private" ? "Private" : "Shared"}
                      </span>
                      <span className="hidden tabular-nums md:inline">{board.elementCount} els</span>
                      <span>{new Date(board.updatedAt).toLocaleDateString()}</span>
                      <button
                        type="button"
                        onClick={() => handleToggleStar(board)}
                        className="t-interactive flex h-7 w-7 items-center justify-center rounded-lg hover:bg-[var(--bg-muted)]"
                        title={board.isStarred ? "Unstar" : "Star"}
                      >
                        <Star
                          className={`h-3.5 w-3.5 ${
                            board.isStarred ? "fill-amber-400 text-amber-400" : ""
                          }`}
                        />
                      </button>
                      {renderBoardActions(board)}
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })()}
      </main>
    </WorkspaceShell>
  );
}
