"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, MessageSquare, RotateCcw, Send, Trash2, X } from "lucide-react";
import type { BoardCommentDto } from "@unamed/shared";
import { sceneToScreen } from "@/engine";
import { useViewportStore } from "@/stores/viewportStore";
import { useCollabStore } from "@/stores/collabStore";
import { useCanvasStore } from "@/stores/canvasStore";
import { apiClient } from "@/lib/apiClient";

export interface CommentLayerProps {
  boardId: string;
  draftPin: { x: number; y: number } | null;
  onClearDraft: () => void;
  onCommentEvent?: (action: "created" | "updated" | "deleted", commentId: string) => void;
}

export function CommentLayer({
  boardId,
  draftPin,
  onClearDraft,
  onCommentEvent,
}: CommentLayerProps) {
  const viewport = useViewportStore();
  const activePageId = useCanvasStore((s) => s.activePageId);
  const readOnly = useCanvasStore((s) => s.readOnly);
  const commentVersion = useCollabStore((s) => s.commentVersion);

  const [comments, setComments] = useState<BoardCommentDto[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [filter, setFilter] = useState<"open" | "resolved">("open");
  const [draftBody, setDraftBody] = useState("");
  const [replyBody, setReplyBody] = useState("");

  const isLocalOrLive =
    !boardId ||
    boardId === "sandbox" ||
    boardId === "pending" ||
    boardId.startsWith("local-") ||
    boardId.startsWith("live-");

  const loadComments = useCallback(async () => {
    if (isLocalOrLive) return;
    try {
      const res = await apiClient.listComments(boardId);
      setComments(res.comments);
    } catch {
      // Offline/guest boards keep ephemeral local state
    }
  }, [boardId, isLocalOrLive]);

  useEffect(() => {
    void loadComments();
  }, [loadComments, commentVersion]);

  const roots = comments.filter(
    (c) =>
      !c.parentId &&
      c.pageId === activePageId &&
      (filter === "open" ? !c.resolved : c.resolved),
  );

  const activeRoot = roots.find((c) => c.id === activeThreadId) ?? null;
  const activeReplies = activeRoot
    ? comments.filter((c) => c.parentId === activeRoot.id)
    : [];

  const handleCreateRoot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftPin || !draftBody.trim()) return;
    const makeLocal = () => {
      const localCmt: BoardCommentDto = {
        id: `local-${crypto.randomUUID().slice(0, 6)}`,
        boardId,
        pageId: activePageId,
        x: draftPin.x,
        y: draftPin.y,
        authorId: "local",
        authorName: "You",
        authorColor: "#EB9B16",
        body: draftBody.trim(),
        parentId: null,
        resolved: false,
        createdAt: new Date().toISOString(),
      };
      setComments((prev) => [...prev, localCmt]);
      setActiveThreadId(localCmt.id);
    };

    if (isLocalOrLive) {
      makeLocal();
    } else {
      try {
        const res = await apiClient.createComment(boardId, {
          pageId: activePageId,
          x: draftPin.x,
          y: draftPin.y,
          body: draftBody.trim(),
        });
        setComments((prev) => [...prev, res.comment]);
        setActiveThreadId(res.comment.id);
        onCommentEvent?.("created", res.comment.id);
      } catch {
        makeLocal();
      }
    }
    setDraftBody("");
    onClearDraft();
  };

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRoot || !replyBody.trim()) return;
    if (isLocalOrLive) {
      const localReply: BoardCommentDto = {
        id: `local-${crypto.randomUUID().slice(0, 6)}`,
        boardId,
        pageId: activePageId,
        x: activeRoot.x,
        y: activeRoot.y,
        authorId: "local",
        authorName: "You",
        authorColor: "#EB9B16",
        body: replyBody.trim(),
        parentId: activeRoot.id,
        resolved: false,
        createdAt: new Date().toISOString(),
      };
      setComments((prev) => [...prev, localReply]);
    } else {
      try {
        const res = await apiClient.createComment(boardId, {
          pageId: activePageId,
          x: activeRoot.x,
          y: activeRoot.y,
          body: replyBody.trim(),
          parentId: activeRoot.id,
        });
        setComments((prev) => [...prev, res.comment]);
        onCommentEvent?.("created", res.comment.id);
      } catch {
        // Ignore offline
      }
    }
    setReplyBody("");
  };

  const handleResolveToggle = async (cmt: BoardCommentDto) => {
    const nextResolved = !cmt.resolved;
    setComments((prev) =>
      prev.map((c) => (c.id === cmt.id ? { ...c, resolved: nextResolved } : c)),
    );
    if (isLocalOrLive) return;
    try {
      await apiClient.updateComment(boardId, cmt.id, { resolved: nextResolved });
      onCommentEvent?.("updated", cmt.id);
    } catch {
      // Ignore offline
    }
  };

  const handleDelete = async (cmt: BoardCommentDto) => {
    setComments((prev) => prev.filter((c) => c.id !== cmt.id && c.parentId !== cmt.id));
    if (activeThreadId === cmt.id) setActiveThreadId(null);
    if (isLocalOrLive) return;
    try {
      await apiClient.deleteComment(boardId, cmt.id);
      onCommentEvent?.("deleted", cmt.id);
    } catch {
      // Ignore offline
    }
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-15 overflow-hidden">
      {/* Compact Open / Resolved pill pinned cleanly away from left StyleInspector */}
      {comments.length > 0 && (
        <div className="pointer-events-auto absolute right-4 top-16 flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 px-2 py-1 text-[11px] shadow-[var(--shadow-island)]">
          <MessageSquare className="h-3 w-3 text-[var(--accent)]" />
          <button
            type="button"
            onClick={() => setFilter("open")}
            className={`rounded px-1.5 py-0.5 font-medium ${
              filter === "open"
                ? "bg-[var(--bg-active-tool)] text-[var(--accent)]"
                : "text-[var(--text-secondary)]"
            }`}
          >
            Open ({comments.filter((c) => !c.parentId && !c.resolved && c.pageId === activePageId).length})
          </button>
          <button
            type="button"
            onClick={() => setFilter("resolved")}
            className={`rounded px-1.5 py-0.5 font-medium ${
              filter === "resolved"
                ? "bg-[var(--bg-active-tool)] text-[var(--accent)]"
                : "text-[var(--text-secondary)]"
            }`}
          >
            Resolved
          </button>
        </div>
      )}

      {/* Existing comment pins */}
      {roots.map((cmt) => {
        const [sx, sy] = sceneToScreen(cmt.x, cmt.y, viewport);
        const isOpen = activeThreadId === cmt.id;
        return (
          <div
            key={cmt.id}
            style={{ left: `${sx}px`, top: `${sy}px` }}
            className="pointer-events-auto absolute -translate-x-1/2 -translate-y-full"
          >
            <button
              type="button"
              onClick={() => setActiveThreadId(isOpen ? null : cmt.id)}
              style={{ backgroundColor: cmt.authorColor || "#EB9B16" }}
              title={`${cmt.authorName}: ${cmt.body}`}
              className="flex h-7 w-7 items-center justify-center rounded-full rounded-bl-xs border-2 border-white text-[11px] font-bold text-white shadow-md transition hover:scale-110"
            >
              {cmt.authorName.slice(0, 1).toUpperCase()}
            </button>

            {isOpen && (
              <div
                onPointerDown={(e) => e.stopPropagation()}
                className="t-dropdown is-open mt-1.5 w-72 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-xs shadow-[var(--shadow-popover)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--text-primary)]">
                    {cmt.authorName}
                  </span>
                  <div className="flex items-center gap-1">
                    {!readOnly && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleResolveToggle(cmt)}
                          title={cmt.resolved ? "Reopen" : "Resolve"}
                          className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-emerald-600"
                        >
                          {cmt.resolved ? (
                            <RotateCcw className="h-3.5 w-3.5" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(cmt)}
                          title="Delete thread"
                          className="rounded p-1 text-[var(--text-secondary)] hover:bg-red-500/10 hover:text-red-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => setActiveThreadId(null)}
                      className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-muted)]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <p className="mt-1.5 whitespace-pre-wrap text-[var(--text-secondary)]">{cmt.body}</p>

                {activeReplies.length > 0 && (
                  <div className="mt-2.5 space-y-2 border-t border-[var(--border-subtle)] pt-2">
                    {activeReplies.map((r) => (
                      <div key={r.id} className="rounded-lg bg-[var(--bg-app)] p-2">
                        <span className="font-medium text-[var(--text-primary)]">
                          {r.authorName}
                        </span>
                        <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">{r.body}</p>
                      </div>
                    ))}
                  </div>
                )}

                {!readOnly && (
                  <form onSubmit={handleReply} className="mt-2.5 flex gap-1.5">
                    <input
                      value={replyBody}
                      onChange={(e) => setReplyBody(e.target.value)}
                      placeholder="Reply..."
                      className="h-7 flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2 text-xs outline-none focus:border-[var(--accent)]"
                    />
                    <button
                      type="submit"
                      className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)]"
                    >
                      <Send className="h-3 w-3" />
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        );
      })}

      {/* Draft new pin composer */}
      {draftPin && (() => {
        const [sx, sy] = sceneToScreen(draftPin.x, draftPin.y, viewport);
        return (
          <form
            onSubmit={handleCreateRoot}
            onPointerDown={(e) => e.stopPropagation()}
            style={{ left: `${sx}px`, top: `${sy}px` }}
            className="pointer-events-auto absolute w-64 -translate-y-2 rounded-xl border border-[var(--accent)] bg-[var(--bg-surface)] p-2.5 shadow-[var(--shadow-popover)]"
          >
            <textarea
              autoFocus
              rows={2}
              value={draftBody}
              onChange={(e) => setDraftBody(e.target.value)}
              placeholder="Leave a comment..."
              className="w-full resize-none rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-2 text-xs outline-none focus:border-[var(--accent)]"
            />
            <div className="mt-2 flex justify-end gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setDraftBody("");
                  onClearDraft();
                }}
                className="rounded-md px-2 py-1 text-[11px] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-md bg-[var(--accent)] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[var(--accent-hover)]"
              >
                Post
              </button>
            </div>
          </form>
        );
      })()}
    </div>
  );
}
