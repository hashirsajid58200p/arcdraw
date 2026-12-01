"use client";

import React, { useEffect, useState } from "react";
import { Check, Copy, Eye, Globe, Headphones, Lock, Pencil, Radio, RefreshCw } from "lucide-react";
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
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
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
    }
  }, [boardId]);

  const isLocalOrLive = boardId === "sandbox" || boardId.startsWith("live-");

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const shareUrl = shareToken && origin ? `${origin}/share?token=${shareToken}` : "";
  const liveEditUrl = activeLiveRoomId && origin ? `${origin}/board?id=${activeLiveRoomId}` : "";
  const liveViewUrl =
    activeLiveRoomId && origin ? `${origin}/board?id=${activeLiveRoomId}&mode=view` : "";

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
        err instanceof Error ? err.message : "Sign in to configure persistent cloud share links.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async (text: string, key: string) => {
    if (!text) return;
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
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
          <DialogTitle>Live Share &amp; Permissions</DialogTitle>
          <DialogDescription>
            Share real-time view or collaborative edit links with live voice huddle, room chat, and
            instant lock controls.
          </DialogDescription>
        </DialogHeader>

        {isLocalOrLive ? (
          <div className="mt-3 space-y-3">
            {!activeLiveRoomId ? (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] p-4">
                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-active-tool)] text-[var(--text-accent)]">
                    <Radio className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-[var(--text-primary)]">
                      Start an Instant Live Studio Room
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                      Your current canvas stays intact and goes live immediately. Anyone with the
                      link sees real-time edits, cursors, room chat, and audio huddle — and you stay
                      Room Host with instant Lock/Unlock controls.
                    </p>
                  </div>
                </div>
                <Button
                  className="mt-3 w-full"
                  size="sm"
                  data-testid="start-live-room-btn"
                  onClick={handleStartLive}
                >
                  <Radio className="h-3.5 w-3.5" />
                  Start Live Collaboration Room
                </Button>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                  <Radio className="h-3.5 w-3.5 animate-pulse" />
                  <span>Live Room Active · Real-time edits, voice &amp; chat enabled</span>
                </div>

                {/* Live Edit Link */}
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] p-2.5">
                  <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-primary)]">
                    <Pencil className="h-3 w-3 text-[var(--text-accent)]" />
                    Live Edit Link (Co-create together)
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      readOnly
                      value={liveEditUrl}
                      data-testid="live-edit-url-input"
                      className="flex-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 font-mono text-[10px] text-[var(--text-primary)] outline-none"
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      data-testid="copy-live-edit-btn"
                      onClick={() => handleCopy(liveEditUrl, "edit")}
                    >
                      {copiedKey === "edit" ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </Button>
                  </div>
                </div>

                {/* Live View-Only Link */}
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] p-2.5">
                  <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-primary)]">
                    <Eye className="h-3 w-3 text-[var(--text-secondary)]" />
                    Live View-Only Link (Watch edits &amp; join voice/chat)
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      readOnly
                      value={liveViewUrl}
                      data-testid="live-view-url-input"
                      className="flex-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 font-mono text-[10px] text-[var(--text-primary)] outline-none"
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      data-testid="copy-live-view-btn"
                      onClick={() => handleCopy(liveViewUrl, "view")}
                    >
                      {copiedKey === "view" ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </Button>
                  </div>
                </div>

                <p className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                  <Headphones className="h-3 w-3 shrink-0" />
                  Use the Lock icon or People tab anytime to promote viewers or lock the canvas.
                </p>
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
                    desc: "Only workspace members can open this board. Revokes live share guests immediately.",
                    icon: Lock,
                  },
                  {
                    id: "link_view",
                    title: "Anyone with link can view live",
                    desc: "Real-time live preview, chat & voice; canvas editing locked server-side.",
                    icon: Eye,
                  },
                  {
                    id: "link_edit",
                    title: "Anyone with link can edit live",
                    desc: "Real-time multiplayer editing, voice huddle & chat via share URL.",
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
                  className="flex-1 bg-transparent font-mono text-[11px] text-[var(--text-primary)] outline-none"
                />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleCopy(shareUrl, "cloud")}
                  data-testid="copy-share-btn"
                >
                  {copiedKey === "cloud" ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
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
