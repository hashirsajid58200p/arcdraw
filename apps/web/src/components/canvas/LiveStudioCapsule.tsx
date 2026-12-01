"use client";

import React from "react";
import {
  Blocks,
  Headphones,
  HelpCircle,
  Lock,
  MessageSquare,
  Mic,
  MicOff,
  Moon,
  MoreHorizontal,
  PhoneOff,
  Play,
  Radio,
  Share2,
  Sun,
  Unlock,
  Volume2,
} from "lucide-react";
import type { CollaboratorPresence, RoomPolicy, RoomRole } from "@unamed/shared";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { LocalVoiceState } from "@/stores/collabStore";

export function LiveStudioCapsule({
  collaborators,
  localClientId,
  localRole,
  roomPolicy,
  followingClientId,
  voiceState,
  unreadChatCount,
  chatOpen,
  spotlightActive,
  libraryOpen,
  tourOpen,
  theme,
  readOnly,
  shareToken,
  onFollowClient,
  onJoinVoice,
  onLeaveVoice,
  onToggleMute,
  onUnlockAudio,
  onToggleChatDrawer,
  onToggleLock,
  onToggleLibrary,
  onStartPresenting,
  onToggleSpotlight,
  onToggleTour,
  onToggleTheme,
  onOpenShare,
}: {
  collaborators: CollaboratorPresence[];
  localClientId: string | null;
  localRole: RoomRole;
  roomPolicy: RoomPolicy;
  followingClientId: string | null;
  voiceState: LocalVoiceState;
  unreadChatCount: number;
  chatOpen: boolean;
  spotlightActive: boolean;
  libraryOpen: boolean;
  tourOpen: boolean;
  theme: "light" | "dark";
  readOnly: boolean;
  shareToken: string | null;
  onFollowClient: (clientId: string | null) => void;
  onJoinVoice: () => void;
  onLeaveVoice: () => void;
  onToggleMute: () => void;
  onUnlockAudio: () => void;
  onToggleChatDrawer: (tab?: "chat" | "people") => void;
  onToggleLock: () => void;
  onToggleLibrary: () => void;
  onStartPresenting: () => void;
  onToggleSpotlight: () => void;
  onToggleTour: () => void;
  onToggleTheme: () => void;
  onOpenShare: () => void;
}) {
  const voiceCount = collaborators.filter((c) => c.inVoice).length;
  const isHost = localRole === "host";
  const canJoinVoice = isHost || roomPolicy.allowGuestVoice;

  return (
    <div className="pointer-events-auto flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 p-1 shadow-[var(--shadow-island)] backdrop-blur-md">
      {/* Live Avatars with Spatial Speaking Rings */}
      <div className="flex items-center -space-x-1.5 pl-1 pr-0.5">
        {collaborators.slice(0, 4).map((c) => {
          const isSelf = c.clientId === localClientId;
          const isFollowing = followingClientId === c.clientId;
          return (
            <button
              key={c.clientId}
              type="button"
              title={
                isSelf
                  ? `${c.name} (${c.role})`
                  : isFollowing
                    ? `Stop following ${c.name}`
                    : `Follow ${c.name}'s viewport (${c.role})`
              }
              onClick={(e) => {
                e.currentTarget.blur();
                if (isSelf) {
                  onToggleChatDrawer("people");
                } else {
                  onFollowClient(isFollowing ? null : c.clientId);
                }
              }}
              style={{ backgroundColor: c.color }}
              className={`relative flex h-7 w-7 items-center justify-center rounded-full border-2 text-[10px] font-semibold text-white transition-transform hover:z-10 hover:scale-105 ${
                c.isSpeaking
                  ? "border-emerald-400 ring-2 ring-emerald-500/50"
                  : isFollowing
                    ? "border-[var(--accent)] ring-2 ring-[var(--accent)]/40"
                    : "border-[var(--bg-surface)]"
              }`}
            >
              {c.name.charAt(0).toUpperCase()}
              {c.inVoice && (
                <span
                  className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border border-[var(--bg-surface)] ${
                    c.isSpeaking ? "bg-emerald-400" : c.isMuted ? "bg-zinc-400" : "bg-amber-400"
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Built-in Audio-Only WebRTC Voice Huddle Pill */}
      {voiceState.inVoice ? (
        <div
          data-testid="voice-huddle-active-pill"
          className="flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-1.5 py-0.5"
        >
          <button
            type="button"
            data-testid="voice-mute-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            title={
              voiceState.listenOnly
                ? "Listen-Only mode"
                : voiceState.muted
                  ? "Unmute microphone"
                  : "Mute microphone"
            }
            className={`flex h-7 items-center gap-1 rounded-md px-2 text-[11px] font-semibold transition-colors ${
              voiceState.muted
                ? "bg-zinc-800/15 text-[var(--text-secondary)] dark:bg-white/10"
                : "bg-emerald-600 text-white"
            }`}
          >
            {voiceState.listenOnly ? (
              <>
                <Headphones className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Listening</span>
              </>
            ) : voiceState.muted ? (
              <>
                <MicOff className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Muted</span>
              </>
            ) : (
              <>
                <Mic className={`h-3.5 w-3.5 ${voiceState.speaking ? "animate-pulse" : ""}`} />
                <span className="hidden sm:inline">{voiceState.speaking ? "Speaking" : "Live"}</span>
              </>
            )}
          </button>

          {voiceState.autoplayBlocked && (
            <button
              type="button"
              data-testid="voice-unlock-audio-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onUnlockAudio();
              }}
              className="flex h-7 items-center gap-1 rounded-md bg-amber-500 px-2 text-[10px] font-semibold text-white"
              title="Browser paused audio — click to enable"
            >
              <Volume2 className="h-3 w-3" />
              Audio
            </button>
          )}

          <button
            type="button"
            data-testid="voice-leave-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onLeaveVoice();
            }}
            title="Leave voice huddle"
            className="flex h-7 w-7 items-center justify-center rounded-md text-red-500 hover:bg-red-500/15"
          >
            <PhoneOff className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          data-testid="voice-join-btn"
          disabled={!canJoinVoice}
          onClick={(e) => {
            e.currentTarget.blur();
            onJoinVoice();
          }}
          title={
            canJoinVoice
              ? "Join live audio huddle (voice-only)"
              : "Voice huddle paused by room host"
          }
          className={`t-interactive inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium ${
            voiceCount > 0
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
              : "border-[var(--border-subtle)] bg-[var(--bg-app)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
          } ${!canJoinVoice ? "cursor-not-allowed opacity-45" : ""}`}
        >
          <Headphones className="h-3.5 w-3.5" />
          <span className="hidden md:inline">Voice</span>
          {voiceCount > 0 && (
            <span className="rounded-full bg-emerald-500 px-1.5 py-0.2 text-[10px] font-medium tabular-nums text-white">
              {voiceCount}
            </span>
          )}
        </button>
      )}

      {/* Room Chat & Permissions Drawer Trigger */}
      <button
        type="button"
        data-testid="open-collab-drawer-btn"
        onClick={(e) => {
          e.currentTarget.blur();
          onToggleChatDrawer("chat");
        }}
        title="Room Chat & Permissions"
        className={`t-interactive relative flex h-8 w-8 items-center justify-center rounded-lg ${
          chatOpen
            ? "bg-[var(--bg-active-tool)] text-[var(--text-accent)]"
            : "text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
        }`}
      >
        <MessageSquare className="h-4 w-4" />
        {unreadChatCount > 0 && (
          <span
            data-testid="chat-unread-badge"
            className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--accent)] px-1 text-[9px] font-bold tabular-nums text-white"
          >
            {unreadChatCount > 9 ? "9+" : unreadChatCount}
          </span>
        )}
      </button>

      {/* Quick Host Lock / Unlock Toggle (or Guest Lock Indicator) */}
      <button
        type="button"
        data-testid="header-lock-toggle-btn"
        onClick={(e) => {
          e.currentTarget.blur();
          if (isHost) {
            onToggleLock();
          } else {
            onToggleChatDrawer("people");
          }
        }}
        title={
          isHost
            ? roomPolicy.locked
              ? "Unlock canvas for guests"
              : "Lock canvas (guests view-only)"
            : roomPolicy.locked
              ? `Locked by ${roomPolicy.lockedByName ?? "Host"}`
              : "Room permissions"
        }
        className={`t-interactive flex h-8 w-8 items-center justify-center rounded-lg ${
          roomPolicy.locked
            ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
            : "text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
        }`}
      >
        {roomPolicy.locked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
      </button>

      <div className="mx-0.5 h-4 w-px bg-[var(--border-subtle)]" />

      {/* Secondary Studio Tools */}
      {!readOnly && (
        <button
          type="button"
          data-testid="open-library-btn"
          title="Templates & Shape Library"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleLibrary();
          }}
          className={`t-interactive hidden h-8 w-8 items-center justify-center rounded-lg sm:flex ${
            libraryOpen
              ? "bg-[var(--bg-active-tool)] text-[var(--text-accent)]"
              : "text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
          }`}
        >
          <Blocks className="h-4 w-4" />
        </button>
      )}

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            data-testid="studio-more-btn"
            title="Present, Spotlight & Studio Guide"
            className="t-interactive flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuItem onClick={onStartPresenting}>
            <Play className="h-3.5 w-3.5" />
            Present Frames
          </DropdownMenuItem>
          <DropdownMenuItem onClick={onToggleSpotlight}>
            <Radio className="h-3.5 w-3.5" />
            {spotlightActive ? "Stop Spotlight" : "Spotlight Everyone"}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={onToggleTour}>
            <HelpCircle className="h-3.5 w-3.5" />
            {tourOpen ? "Hide Studio Tips" : "Show Studio Tips"}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <button
        type="button"
        onClick={(e) => {
          e.currentTarget.blur();
          onToggleTheme();
        }}
        title="Toggle light/dark mode"
        className="t-interactive flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
      >
        {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
      </button>

      {!shareToken && (
        <button
          type="button"
          data-testid="open-share-btn"
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenShare();
          }}
          className="t-interactive inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 text-xs font-semibold text-[var(--accent-foreground)] shadow-xs hover:bg-[var(--accent-hover)]"
        >
          <Share2 className="h-3.5 w-3.5" />
          Share
        </button>
      )}
    </div>
  );
}
