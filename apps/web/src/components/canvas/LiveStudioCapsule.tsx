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
  Sun,
  Unlock,
  Users,
  Volume2,
} from "lucide-react";
import type { CollaboratorPresence, RoomPolicy, RoomRole } from "@unamed/shared";
import { UserAvatar } from "@/components/ui/UserAvatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { LocalVoiceState } from "@/stores/collabStore";

export function LiveStudioCapsule({
  isLocalOnly = false,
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
  isLocalOnly?: boolean;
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
    <TooltipProvider delayDuration={150}>
      <div className="pointer-events-auto flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 p-1 shadow-[var(--shadow-island)] backdrop-blur-md">
        {!isLocalOnly && (
          <>
            {collaborators.length > 0 && (
              <div className="flex items-center -space-x-1.5 pl-1 pr-0.5">
                {collaborators.slice(0, 4).map((c) => {
                  const isSelf = c.clientId === localClientId;
                  const isFollowing = followingClientId === c.clientId;
                  return (
                    <Tooltip key={c.clientId}>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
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
                          {c.avatarUrl ? (
                            <UserAvatar
                              name={c.name}
                              color={c.color}
                              avatarUrl={c.avatarUrl}
                              size="sm"
                              className="h-full w-full ring-0"
                            />
                          ) : (
                            c.name.charAt(0).toUpperCase()
                          )}
                          {c.inVoice && (
                            <span
                              className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border border-[var(--bg-surface)] ${
                                c.isSpeaking
                                  ? "bg-emerald-400"
                                  : c.isMuted
                                    ? "bg-zinc-400"
                                    : "bg-amber-400"
                              }`}
                            />
                          )}
                        </button>
                      </TooltipTrigger>
                      <TooltipContent>
                        {isSelf
                          ? `${c.name} (You)`
                          : isFollowing
                            ? `Stop following ${c.name}`
                            : `Follow ${c.name}`}
                      </TooltipContent>
                    </Tooltip>
                  );
                })}
              </div>
            )}

            {/* Consistent Icon-Only Voice Controls (Tooltip explains action on hover) */}
            {voiceState.inVoice ? (
              <div
                data-testid="voice-huddle-active-pill"
                className="flex items-center gap-0.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 p-0.5"
              >
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      data-testid="voice-mute-btn"
                      aria-label={
                        voiceState.listenOnly
                          ? "Listening only"
                          : voiceState.muted
                            ? "Unmute mic"
                            : "Mute mic"
                      }
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onToggleMute();
                      }}
                      className={`flex h-7 w-7 items-center justify-center rounded-md transition-colors ${
                        voiceState.muted
                          ? "bg-zinc-800/15 text-[var(--text-secondary)] dark:bg-white/10"
                          : "bg-emerald-600 text-white"
                      }`}
                    >
                      {voiceState.listenOnly ? (
                        <Headphones className="h-3.5 w-3.5" />
                      ) : voiceState.muted ? (
                        <MicOff className="h-3.5 w-3.5" />
                      ) : (
                        <Mic className={`h-3.5 w-3.5 ${voiceState.speaking ? "animate-pulse" : ""}`} />
                      )}
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>
                    {voiceState.listenOnly
                      ? "Listening only"
                      : voiceState.muted
                        ? "Unmute mic"
                        : voiceState.speaking
                          ? "Speaking (click to mute)"
                          : "Mute mic"}
                  </TooltipContent>
                </Tooltip>

                {voiceState.autoplayBlocked && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        data-testid="voice-unlock-audio-btn"
                        aria-label="Enable audio"
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onUnlockAudio();
                        }}
                        className="flex h-7 w-7 items-center justify-center rounded-md bg-amber-500 text-white"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent>Enable room audio</TooltipContent>
                  </Tooltip>
                )}

                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      data-testid="voice-leave-btn"
                      aria-label="Leave voice"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onLeaveVoice();
                      }}
                      className="flex h-7 w-7 items-center justify-center rounded-md text-red-500 hover:bg-red-500/15"
                    >
                      <PhoneOff className="h-3.5 w-3.5" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>Leave voice</TooltipContent>
                </Tooltip>
              </div>
            ) : (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    data-testid="voice-join-btn"
                    aria-label="Join with mic"
                    disabled={!canJoinVoice}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onJoinVoice();
                    }}
                    className={`t-interactive relative flex h-8 w-8 items-center justify-center rounded-lg ${
                      voiceCount > 0
                        ? "bg-emerald-500/12 text-emerald-600 dark:text-emerald-300"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
                    } ${!canJoinVoice ? "cursor-not-allowed opacity-45" : ""}`}
                  >
                    <Mic className="h-4 w-4" />
                    {voiceCount > 0 && (
                      <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-500 px-1 text-[9px] font-bold tabular-nums text-white">
                        {voiceCount}
                      </span>
                    )}
                  </button>
                </TooltipTrigger>
                <TooltipContent>
                  {canJoinVoice ? "Join with mic" : "Host disabled mic for guests"}
                </TooltipContent>
              </Tooltip>
            )}

            {/* Chat */}
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  data-testid="open-collab-drawer-btn"
                  aria-label="Chat"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleChatDrawer("chat");
                  }}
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
              </TooltipTrigger>
              <TooltipContent>Chat</TooltipContent>
            </Tooltip>

            {/* People */}
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  data-testid="header-people-btn"
                  aria-label="People & permissions"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleChatDrawer("people");
                  }}
                  className="t-interactive hidden h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)] sm:flex"
                >
                  <Users className="h-4 w-4" />
                </button>
              </TooltipTrigger>
              <TooltipContent>People &amp; permissions</TooltipContent>
            </Tooltip>

            {/* Lock */}
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  data-testid="header-lock-toggle-btn"
                  aria-label={roomPolicy.locked ? "Unlock board" : "Lock board"}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    if (isHost) {
                      onToggleLock();
                    } else {
                      onToggleChatDrawer("people");
                    }
                  }}
                  className={`t-interactive flex h-8 w-8 items-center justify-center rounded-lg ${
                    roomPolicy.locked
                      ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {roomPolicy.locked ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
                </button>
              </TooltipTrigger>
              <TooltipContent>
                {isHost
                  ? roomPolicy.locked
                    ? "Unlock board for guests"
                    : "Lock board for guests"
                  : roomPolicy.locked
                    ? `Locked by ${roomPolicy.lockedByName ?? "Host"}`
                    : "Room permissions"}
              </TooltipContent>
            </Tooltip>

            <div className="mx-0.5 h-4 w-px bg-[var(--border-subtle)]" />
          </>
        )}

        {!readOnly && (
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                data-testid="open-library-btn"
                aria-label="Templates & shapes"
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
            </TooltipTrigger>
            <TooltipContent>Templates &amp; shapes</TooltipContent>
          </Tooltip>
        )}

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              data-testid="studio-more-btn"
              title="More options"
              aria-label="More options"
              className="t-interactive flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem onClick={onStartPresenting}>
              <Play className="h-3.5 w-3.5" />
              Present frames
            </DropdownMenuItem>
            {!isLocalOnly && (
              <DropdownMenuItem onClick={onToggleSpotlight}>
                <Radio className="h-3.5 w-3.5" />
                {spotlightActive ? "Stop spotlight" : "Bring everyone here"}
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onClick={onToggleTour}>
              <HelpCircle className="h-3.5 w-3.5" />
              {tourOpen ? "Hide tips" : "Show quick tips"}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              aria-label="Toggle light/dark mode"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleTheme();
              }}
              className="t-interactive flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
            >
              {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>
          </TooltipTrigger>
          <TooltipContent>{theme === "light" ? "Dark mode" : "Light mode"}</TooltipContent>
        </Tooltip>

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
            <Radio className="h-3.5 w-3.5" />
            {isLocalOnly ? "Go live" : "Share"}
          </button>
        )}
      </div>
    </TooltipProvider>
  );
}
