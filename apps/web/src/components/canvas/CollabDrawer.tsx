"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Crosshair,
  Crown,
  Eye,
  Link2,
  Lock,
  MessageSquare,
  Mic,
  MicOff,
  Pencil,
  Send,
  Unlock,
  UserMinus,
  Users,
  X,
} from "lucide-react";
import type { RoomPolicy } from "@unamed/shared";
import { StudioSidePanel } from "@/components/ui/sheet";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { useCanvasStore } from "@/stores/canvasStore";
import { useCollabStore } from "@/stores/collabStore";

const QUICK_EMOJIS = ["👍", "🔥", "👀", "✅"];

function resolveSelectedNodeMeta(): { id: string; label: string } | null {
  const { elements, selectedIds } = useCanvasStore.getState();
  if (selectedIds.length === 0) return null;
  const target = elements.find((e) => !e.isDeleted && e.id === selectedIds[0]);
  if (!target) return null;

  let label = "";
  if ("text" in target && typeof target.text === "string" && target.text.trim()) {
    label = target.text.trim().split("\n")[0] ?? "";
  } else if ("label" in target && typeof target.label === "string" && target.label.trim()) {
    label = target.label.trim();
  } else {
    const boundText = elements.find(
      (e) => !e.isDeleted && e.type === "text" && e.containerId === target.id && e.text.trim(),
    );
    if (boundText && boundText.type === "text") {
      label = boundText.text.trim().split("\n")[0] ?? "";
    }
  }

  const fallbackName =
    target.type === "code-block"
      ? "Code Block"
      : target.type === "mindmap-node"
        ? "Mindmap Node"
        : target.type.charAt(0).toUpperCase() + target.type.slice(1);

  return {
    id: target.id,
    label: (label || fallbackName).slice(0, 32),
  };
}

export function CollabDrawer({
  open,
  initialTab = "chat",
  onClose,
  onSendChat,
  onReactChat,
  onTyping,
  onUpdatePolicy,
  onUpdateMemberRole,
  onFollowClient,
  onJumpToElement,
}: {
  open: boolean;
  initialTab?: "chat" | "people";
  onClose: () => void;
  onSendChat: (text: string, elementRef?: { id: string; label: string } | null) => void;
  onReactChat: (messageId: string, emoji: string) => void;
  onTyping: (isTyping: boolean) => void;
  onUpdatePolicy: (
    patch: Partial<
      Pick<RoomPolicy, "locked" | "allowGuestVoice" | "allowGuestChat" | "defaultGuestRole">
    >,
  ) => void;
  onUpdateMemberRole: (
    targetClientId: string,
    opts: { role?: "editor" | "viewer"; forceMute?: boolean; kick?: boolean },
  ) => void;
  onFollowClient: (clientId: string | null) => void;
  onJumpToElement: (elementId: string) => void;
}) {
  const [tab, setTab] = useState<"chat" | "people">(initialTab);
  const [draft, setDraft] = useState("");
  const [attachSelected, setAttachSelected] = useState(false);

  const localClientId = useCollabStore((s) => s.clientId);
  const localRole = useCollabStore((s) => s.localRole);
  const roomPolicy = useCollabStore((s) => s.roomPolicy);
  const collaborators = useCollabStore((s) => s.collaborators);
  const followingClientId = useCollabStore((s) => s.followingClientId);
  const chatMessages = useCollabStore((s) => s.chatMessages);
  const typingUsers = useCollabStore((s) => s.typingUsers);
  const selectedIds = useCanvasStore((s) => s.selectedIds);
  const elements = useCanvasStore((s) => s.elements);

  const scrollBoxRef = useRef<HTMLDivElement | null>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab, open]);

  useEffect(() => {
    if (open && tab === "chat" && scrollBoxRef.current) {
      scrollBoxRef.current.scrollTop = scrollBoxRef.current.scrollHeight;
    }
  }, [chatMessages.length, open, tab]);

  const selectedMeta = useMemo(
    () => (selectedIds.length > 0 ? resolveSelectedNodeMeta() : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedIds, elements],
  );

  useEffect(() => {
    if (!selectedMeta) setAttachSelected(false);
  }, [selectedMeta]);

  const isHost = localRole === "host";
  const canSendChat = isHost || roomPolicy.allowGuestChat;

  const typingList = useMemo(
    () =>
      Object.entries(typingUsers)
        .filter(([cid]) => cid !== localClientId)
        .map(([, name]) => name),
    [typingUsers, localClientId],
  );

  const handleDraftChange = (val: string) => {
    setDraft(val);
    onTyping(val.trim().length > 0);
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => onTyping(false), 1800);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || !canSendChat) return;
    onSendChat(trimmed, attachSelected ? selectedMeta : null);
    setDraft("");
    setAttachSelected(false);
    onTyping(false);
  };

  return (
    <StudioSidePanel
      open={open}
      onClose={onClose}
      side="right"
      testId="collab-drawer"
      className="w-88"
      title="Chat"
      subtitle={`${collaborators.length || 1} in room · ${localRole === "host" ? "Host" : localRole === "editor" ? "Can edit" : "Watch only"}`}
      icon={
        <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] text-[var(--text-accent)]">
          <MessageSquare className="h-4 w-4" />
        </span>
      }
    >
      <div className="sticky -top-4 z-10 -mx-4 -mt-4 mb-3 flex items-center gap-5 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 pt-3 text-xs">
        <button
          type="button"
          data-testid="collab-tab-chat"
          onClick={() => setTab("chat")}
          className={`relative flex items-center gap-1.5 pb-2.5 font-medium transition-colors ${
            tab === "chat"
              ? "text-[var(--text-primary)]"
              : "text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
          }`}
        >
          <MessageSquare className="h-3.5 w-3.5" />
          <span>Chat</span>
          {chatMessages.length > 0 && (
            <span className="rounded-full bg-[var(--bg-muted)] px-1.5 py-0.5 text-[10px] font-medium tabular-nums leading-none text-[var(--text-secondary)]">
              {chatMessages.length}
            </span>
          )}
          {tab === "chat" && (
            <span className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-[var(--accent)]" />
          )}
        </button>
        <button
          type="button"
          data-testid="collab-tab-people"
          onClick={() => setTab("people")}
          className={`relative flex items-center gap-1.5 pb-2.5 font-medium transition-colors ${
            tab === "people"
              ? "text-[var(--text-primary)]"
              : "text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
          }`}
        >
          <Users className="h-3.5 w-3.5" />
          <span>People</span>
          <span className="rounded-full bg-[var(--bg-muted)] px-1.5 py-0.5 text-[10px] font-medium tabular-nums leading-none text-[var(--text-secondary)]">
            {collaborators.length || 1}
          </span>
          {tab === "people" && (
            <span className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-[var(--accent)]" />
          )}
        </button>
      </div>

      {tab === "chat" ? (
        <div className="flex h-[calc(100vh-286px)] min-h-[220px] flex-col">
          <div
            ref={scrollBoxRef}
            className="scrollbar-thin -mx-2 flex-1 overflow-y-auto px-2 pb-2"
          >
            {chatMessages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center px-5 text-center">
                <div className="mb-2.5 flex h-9 w-9 items-center justify-center rounded-full bg-[var(--bg-muted)] text-[var(--text-secondary)]">
                  <MessageSquare className="h-4 w-4" />
                </div>
                <p className="text-xs font-medium text-[var(--text-primary)]">
                  No messages yet
                </p>
                <p className="mt-1 max-w-[220px] text-[11px] leading-relaxed text-[var(--text-muted)]">
                  Say hello, or select a shape on the board to add a shape link.
                </p>
              </div>
            ) : (
              chatMessages.map((msg, idx) => {
                const mine = msg.senderClientId === localClientId;
                const prev = idx > 0 ? chatMessages[idx - 1] : undefined;
                const isGrouped = Boolean(
                  prev &&
                    prev.senderClientId === msg.senderClientId &&
                    new Date(msg.createdAt).getTime() - new Date(prev.createdAt).getTime() <
                      3 * 60_000,
                );
                const reactionEntries = Object.entries(msg.reactions ?? {}).filter(
                  ([, users]) => users.length > 0,
                );
                const timeLabel = new Date(msg.createdAt).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                });

                return (
                  <div
                    key={msg.id}
                    data-testid={`chat-msg-${msg.id}`}
                    className={`group relative rounded-lg px-2 transition-colors hover:bg-[var(--bg-muted)]/55 ${
                      isGrouped ? "py-1" : idx === 0 ? "pb-1 pt-0.5" : "mt-2.5 pb-1 pt-1.5"
                    }`}
                  >
                    <div className="pointer-events-none absolute -top-2.5 right-1.5 z-10 flex items-center gap-0.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1 py-0.5 opacity-0 shadow-md transition-opacity group-hover:pointer-events-auto group-hover:opacity-100">
                      {QUICK_EMOJIS.map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => onReactChat(msg.id, emoji)}
                          className="rounded-full px-1 py-0.5 text-[11px] leading-none transition-transform hover:scale-110 hover:bg-[var(--bg-hover)]"
                          title={`React ${emoji}`}
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>

                    {!isGrouped && (
                      <div className="mb-0.5 flex items-center gap-2">
                        <UserAvatar
                          name={mine ? "You" : msg.name}
                          color={msg.color}
                          avatarUrl={
                            msg.avatarUrl ??
                            collaborators.find((c) => c.clientId === msg.senderClientId)?.avatarUrl
                          }
                          size="xs"
                          className="h-[22px] w-[22px]"
                        />
                        <div className="flex min-w-0 items-baseline gap-1.5">
                          <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                            {mine ? "You" : msg.name}
                          </span>
                          {msg.username && (
                            <span className="truncate font-mono text-[10px] text-[var(--text-muted)]">
                              @{msg.username}
                            </span>
                          )}
                        </div>
                        <span className="ml-auto text-[10px] tabular-nums text-[var(--text-muted)]">
                          {timeLabel}
                        </span>
                      </div>
                    )}

                    <div className="pl-[30px] text-xs">
                      <p className="whitespace-pre-wrap break-words leading-relaxed text-[var(--text-primary)]/95">
                        {msg.text}
                      </p>

                      {msg.elementRefId && (
                        <button
                          type="button"
                          data-testid={`chat-node-jump-${msg.elementRefId}`}
                          onClick={() => onJumpToElement(msg.elementRefId!)}
                          className="mt-1 inline-flex items-center gap-1 rounded-md bg-[var(--accent)]/14 px-2 py-0.5 text-[11px] font-medium text-[var(--text-accent)] transition-colors hover:bg-[var(--accent)]/24"
                        >
                          <Crosshair className="h-3 w-3 shrink-0" />
                          {msg.elementRefLabel || "Shape link"}
                        </button>
                      )}

                      {reactionEntries.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap items-center gap-1">
                          {reactionEntries.map(([emoji, users]) => {
                            const reactedByMe = localClientId ? users.includes(localClientId) : false;
                            return (
                              <button
                                key={emoji}
                                type="button"
                                onClick={() => onReactChat(msg.id, emoji)}
                                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] transition-colors ${
                                  reactedByMe
                                    ? "bg-[var(--accent)]/18 text-[var(--text-accent)] ring-1 ring-[var(--accent)]/40"
                                    : "bg-[var(--bg-muted)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                                }`}
                              >
                                <span>{emoji}</span>
                                <span className="tabular-nums">{users.length}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {typingList.length > 0 && (
            <p className="mb-1 px-1 text-[10px] text-[var(--text-muted)]">
              {typingList.join(", ")} {typingList.length === 1 ? "is" : "are"} typing...
            </p>
          )}

          <form onSubmit={handleSubmit} className="pt-2">
            {canSendChat ? (
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-app)] p-1.5 transition-colors focus-within:border-[var(--border-strong)]">
                {selectedMeta && (
                  <div className="mb-1 flex items-center justify-between px-1">
                    <button
                      type="button"
                      data-testid="chat-attach-node-btn"
                      onClick={() => setAttachSelected((v) => !v)}
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-medium transition-colors ${
                        attachSelected
                          ? "bg-[var(--accent)]/16 text-[var(--text-accent)]"
                          : "text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {attachSelected ? (
                        <Check className="h-3 w-3" />
                      ) : (
                        <Link2 className="h-3 w-3" />
                      )}
                      {attachSelected
                        ? `Shape link: ${selectedMeta.label}`
                        : `Attach shape link (${selectedMeta.label})`}
                    </button>
                    {attachSelected && (
                      <button
                        type="button"
                        onClick={() => setAttachSelected(false)}
                        aria-label="Remove shape link"
                        className="rounded p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                )}

                <div className="flex items-center gap-1.5">
                  <input
                    data-testid="chat-input"
                    value={draft}
                    onChange={(e) => handleDraftChange(e.target.value)}
                    placeholder="Write a message..."
                    className="h-8 flex-1 bg-transparent px-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                  />
                  <button
                    type="submit"
                    data-testid="chat-send-btn"
                    disabled={!draft.trim()}
                    aria-label="Send message"
                    className="t-interactive flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)] text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)] disabled:opacity-35"
                  >
                    <Send className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2.5 text-center text-[11px] text-[var(--text-muted)]">
                Host paused chat for guests.
              </div>
            )}
          </form>
        </div>
      ) : (
        <div className="space-y-5">
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                Room permissions
              </span>
              <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                {isHost ? "Host controls" : "Managed by host"}
              </span>
            </div>

            <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
              <button
                type="button"
                data-testid="host-lock-toggle"
                disabled={!isHost}
                onClick={() => onUpdatePolicy({ locked: !roomPolicy.locked })}
                className={`flex w-full items-center justify-between py-2.5 text-left text-xs transition-colors ${
                  !isHost ? "cursor-default opacity-75" : "hover:bg-[var(--bg-muted)]/35"
                }`}
              >
                <span className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
                  {roomPolicy.locked ? (
                    <Lock className="h-3.5 w-3.5 text-amber-500" />
                  ) : (
                    <Unlock className="h-3.5 w-3.5 text-emerald-500" />
                  )}
                  <span>Lock board for guests</span>
                </span>
                <span
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                    roomPolicy.locked ? "bg-amber-500" : "bg-[var(--border-strong)]"
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform ${
                      roomPolicy.locked ? "translate-x-4.5" : "translate-x-1"
                    }`}
                  />
                </span>
              </button>

              <button
                type="button"
                data-testid="host-allow-chat-toggle"
                disabled={!isHost}
                onClick={() => onUpdatePolicy({ allowGuestChat: !roomPolicy.allowGuestChat })}
                className={`flex w-full items-center justify-between py-2.5 text-left text-xs transition-colors ${
                  !isHost ? "cursor-default opacity-75" : "hover:bg-[var(--bg-muted)]/35"
                }`}
              >
                <span className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
                  <MessageSquare className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                  <span>Guests can chat</span>
                </span>
                <span
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                    roomPolicy.allowGuestChat ? "bg-emerald-500" : "bg-[var(--border-strong)]"
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform ${
                      roomPolicy.allowGuestChat ? "translate-x-4.5" : "translate-x-1"
                    }`}
                  />
                </span>
              </button>

              <button
                type="button"
                data-testid="host-allow-voice-toggle"
                disabled={!isHost}
                onClick={() => onUpdatePolicy({ allowGuestVoice: !roomPolicy.allowGuestVoice })}
                className={`flex w-full items-center justify-between py-2.5 text-left text-xs transition-colors ${
                  !isHost ? "cursor-default opacity-75" : "hover:bg-[var(--bg-muted)]/35"
                }`}
              >
                <span className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
                  <Mic className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                  <span>Guests can use mic</span>
                </span>
                <span
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                    roomPolicy.allowGuestVoice ? "bg-emerald-500" : "bg-[var(--border-strong)]"
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform ${
                      roomPolicy.allowGuestVoice ? "translate-x-4.5" : "translate-x-1"
                    }`}
                  />
                </span>
              </button>

              <div className="flex items-center justify-between gap-2 py-2.5 text-xs">
                <span className="font-medium text-[var(--text-primary)]">New guests</span>
                <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-0.5 text-[11px]">
                  <button
                    type="button"
                    data-testid="host-default-role-editor"
                    disabled={!isHost}
                    onClick={() => onUpdatePolicy({ defaultGuestRole: "editor" })}
                    className={`rounded-md px-2 py-0.5 font-medium transition-colors ${
                      roomPolicy.defaultGuestRole === "editor"
                        ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                        : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    } ${!isHost ? "cursor-default opacity-75" : ""}`}
                  >
                    Can edit
                  </button>
                  <button
                    type="button"
                    data-testid="host-default-role-viewer"
                    disabled={!isHost}
                    onClick={() => onUpdatePolicy({ defaultGuestRole: "viewer" })}
                    className={`rounded-md px-2 py-0.5 font-medium transition-colors ${
                      roomPolicy.defaultGuestRole === "viewer"
                        ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                        : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    } ${!isHost ? "cursor-default opacity-75" : ""}`}
                  >
                    Watch only
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-[11px] font-semibold text-[var(--text-muted)]">
              In room · <span className="tabular-nums">{collaborators.length || 1}</span>
            </p>
            <div className="divide-y divide-[var(--border-subtle)]">
              {collaborators.map((c) => {
                const isSelf = c.clientId === localClientId;
                const isFollowing = followingClientId === c.clientId;
                return (
                  <div
                    key={c.clientId}
                    data-testid={`participant-row-${c.clientId}`}
                    className="flex items-center justify-between gap-2 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <UserAvatar
                        name={c.name}
                        color={c.color}
                        avatarUrl={c.avatarUrl}
                        size="sm"
                        className={
                          c.isSpeaking
                            ? "ring-2 ring-emerald-500 ring-offset-2 ring-offset-[var(--bg-surface)]"
                            : ""
                        }
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                            {c.name} {isSelf ? "(You)" : ""}
                          </p>
                          {c.username && (
                            <span className="truncate font-mono text-[10px] text-[var(--text-muted)]">
                              @{c.username}
                            </span>
                          )}
                          {c.role === "host" && (
                            <Crown className="h-3 w-3 shrink-0 text-amber-500" />
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 text-[10px] text-[var(--text-muted)]">
                          <span>
                            {c.role === "host"
                              ? "Host"
                              : c.role === "editor"
                                ? "Can edit"
                                : "Watch only"}
                          </span>
                          {c.inVoice && (
                            <span className="inline-flex items-center gap-1 text-emerald-500">
                              ·{" "}
                              {c.listenOnly ? (
                                "Listening only"
                              ) : c.isSpeaking ? (
                                "Speaking"
                              ) : c.isMuted ? (
                                <MicOff className="h-2.5 w-2.5 text-[var(--text-muted)]" />
                              ) : (
                                <Mic className="h-2.5 w-2.5" />
                              )}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {!isSelf && (
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onFollowClient(isFollowing ? null : c.clientId)}
                          title={isFollowing ? "Stop following" : "Follow view"}
                          className={`flex h-7 w-7 items-center justify-center rounded-lg text-[10px] transition-colors ${
                            isFollowing
                              ? "bg-[var(--bg-active-tool)] text-[var(--text-accent)]"
                              : "text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
                          }`}
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>

                        {isHost && c.role !== "host" && (
                          <>
                            <button
                              type="button"
                              data-testid={`host-role-toggle-${c.clientId}`}
                              onClick={() =>
                                onUpdateMemberRole(c.clientId, {
                                  role: c.role === "editor" ? "viewer" : "editor",
                                })
                              }
                              title={
                                c.role === "editor"
                                  ? "Switch to watch only"
                                  : "Allow editing"
                              }
                              className="flex h-7 items-center gap-1 rounded-lg bg-[var(--bg-muted)] px-2 text-[10px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-hover)]"
                            >
                              {c.role === "editor" ? (
                                <>
                                  <Eye className="h-3 w-3" /> Watch
                                </>
                              ) : (
                                <>
                                  <Pencil className="h-3 w-3" /> Edit
                                </>
                              )}
                            </button>

                            {c.inVoice && !c.isMuted && (
                              <button
                                type="button"
                                data-testid={`host-mute-${c.clientId}`}
                                onClick={() => onUpdateMemberRole(c.clientId, { forceMute: true })}
                                title="Mute mic"
                                className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
                              >
                                <MicOff className="h-3.5 w-3.5" />
                              </button>
                            )}

                            <button
                              type="button"
                              data-testid={`host-kick-${c.clientId}`}
                              onClick={() => onUpdateMemberRole(c.clientId, { kick: true })}
                              title="Remove from room"
                              className="flex h-7 w-7 items-center justify-center rounded-lg text-red-500 hover:bg-red-500/10"
                            >
                              <UserMinus className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </StudioSidePanel>
  );
}
