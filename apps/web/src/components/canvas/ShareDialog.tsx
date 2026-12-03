"use client";

import React, { useEffect, useState } from "react";
import { Check, Copy, Eye, Globe, Lock, Radio, RefreshCw } from "lucide-react";
import type { BoardAccessLevel } from "@unamed/shared";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { apiClient } from "@/lib/apiClient";

export function ShareDialog({
  open,
  onOpenChange,
  boardId,
  initialAccessLevel = "private",
  initialShareToken = null,
  onUpdated,
  onStartLiveRoom,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  boardId: string;
  initialAccessLevel?: BoardAccessLevel;
  initialShareToken?: string | null;
  onUpdated?: (accessLevel: BoardAccessLevel, shareToken: string | null) => void;
  onStartLiveRoom?: () => string;
}) {
  const [accessLevel, setAccessLevel] = useState<BoardAccessLevel>(initialAccessLevel);
  const [shareToken, setShareToken] = useState<string | null>(initialShareToken);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [watchOnlyLink, setWatchOnlyLink] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeLiveRoomId, setActiveLiveRoomId] = useState<string | null>(
    boardId.startsWith("live-") ? boardId : null,
  );

  useEffect(() => {
    setAccessLevel(initialAccessLevel);
    setShareToken(initialShareToken);
  }, [initialAccessLevel, initialShareToken]);

  useEffect(() => {
    if (boardId.startsWith("live-")) {
      setActiveLiveRoomId(boardId);
    } else if (boardId === "sandbox" || boardId.startsWith("local-")) {
      setActiveLiveRoomId(null);
    }
  }, [boardId]);

  const isLocalOrLive =
    boardId === "sandbox" || boardId.startsWith("local-") || boardId.startsWith("live-");

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const shareUrl = shareToken && origin ? `${origin}/share?token=${shareToken}` : "";
  const liveShareUrl =
    activeLiveRoomId && origin
      ? `${origin}/board?id=${activeLiveRoomId}${watchOnlyLink ? "&mode=view" : ""}`
      : "";

  const updateAccess = async (nextLevel: BoardAccessLevel, regenerate = false) => {
    setSaving(true);
    setErrorMsg(null);
    try {
      const res = await apiClient.shareBoard(boardId, nextLevel, regenerate);
      setAccessLevel(res.accessLevel);
      setShareToken(res.shareToken);
      onUpdated?.(res.accessLevel, res.shareToken);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not update share settings.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async (text: string) => {
    if (!text) return;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleStartLive = () => {
    if (!onStartLiveRoom) return;
    const roomId = onStartLiveRoom();
    setActiveLiveRoomId(roomId);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{isLocalOrLive ? "Go live" : "Share board"}</DialogTitle>
          <DialogDescription>
            {isLocalOrLive
              ? activeLiveRoomId
                ? "Copy this link to invite people to your board."
                : "Start a live session and get a shareable link."
              : "Choose who can open this board."}
          </DialogDescription>
        </DialogHeader>

        {isLocalOrLive ? (
          <div className="mt-2">
            {!activeLiveRoomId ? (
              <Button
                className="h-10 w-full gap-2 text-xs font-semibold"
                data-testid="start-live-room-btn"
                onClick={handleStartLive}
              >
                <Radio className="h-4 w-4" />
                Go live
              </Button>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  <span className="inline-flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    LIVE
                  </span>
                  <span className="text-[11px] tabular-nums opacity-90">
                    {activeLiveRoomId.replace(/^live-/, "")}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    readOnly
                    value={liveShareUrl}
                    data-testid="live-edit-url-input"
                    onFocus={(e) => e.currentTarget.select()}
                    className="h-9 flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2.5 text-xs text-[var(--text-primary)] outline-none"
                  />
                  <Button
                    size="sm"
                    className="h-9 min-w-[84px] gap-1.5 font-semibold"
                    data-testid="copy-live-edit-btn"
                    onClick={() => handleCopy(liveShareUrl)}
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy
                      </>
                    )}
                  </Button>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={watchOnlyLink}
                  data-testid="watch-only-link-toggle"
                  onClick={() => setWatchOnlyLink((v) => !v)}
                  className="flex w-full items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2 text-xs transition-colors hover:border-[var(--border-strong)]"
                >
                  <span className="inline-flex items-center gap-2 font-medium text-[var(--text-primary)]">
                    <Eye className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                    Watch-only link
                  </span>
                  <span
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                      watchOnlyLink ? "bg-[var(--accent)]" : "bg-[var(--border-strong)]"
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform ${
                        watchOnlyLink ? "translate-x-4.5" : "translate-x-1"
                      }`}
                    />
                  </span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="mt-3 space-y-2">
              {(
                [
                  {
                    id: "private",
                    title: "Private",
                    desc: "Only you can open this board.",
                    icon: Lock,
                  },
                  {
                    id: "link_view",
                    title: "Watch link",
                    desc: "Anyone with the link can watch live.",
                    icon: Eye,
                  },
                  {
                    id: "link_edit",
                    title: "Share link",
                    desc: "Anyone with the link can draw and chat.",
                    icon: Globe,
                  },
                ] as const
              ).map((opt) => {
                const Icon = opt.icon;
                const active = accessLevel === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={saving}
                    data-testid={`share-level-${opt.id}`}
                    onClick={() => updateAccess(opt.id)}
                    className={`t-interactive flex w-full items-start gap-3 rounded-lg border p-3 text-left ${
                      active
                        ? "border-[var(--accent)] bg-[var(--bg-active-tool)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-muted)]"
                    }`}
                  >
                    <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-secondary)]" />
                    <div>
                      <p className="text-xs font-semibold text-[var(--text-primary)]">{opt.title}</p>
                      <p className="text-[11px] text-[var(--text-secondary)]">{opt.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            {errorMsg && (
              <div className="mt-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-2 text-xs text-amber-700 dark:text-amber-300">
                {errorMsg}
              </div>
            )}

            {shareToken && accessLevel !== "private" && (
              <div className="mt-3 flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-2">
                <input
                  readOnly
                  value={shareUrl}
                  data-testid="share-link-input"
                  className="flex-1 bg-transparent text-xs text-[var(--text-primary)] outline-none"
                />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleCopy(shareUrl)}
                  data-testid="copy-share-btn"
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  title="Regenerate link"
                  onClick={() => updateAccess(accessLevel, true)}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </Button>
              </div>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
