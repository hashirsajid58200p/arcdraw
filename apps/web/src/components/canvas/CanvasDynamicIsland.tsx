"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  CloudOff,
  Eye,
  Loader2,
  Lock,
  MicOff,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Timer,
  Users,
} from "lucide-react";
import type { TimerSyncState } from "@unamed/shared";
import {
  DynamicContainer,
  DynamicDiv,
  DynamicIsland,
  DynamicIslandProvider,
  DynamicTitle,
  useDynamicIslandSize,
} from "@/components/ui/dynamic-island";
import type { SyncStatus } from "@/lib/collabClient";

function formatSeconds(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

function DynamicIslandStatusInner({
  syncStatus,
  collaboratorCount,
  followingName,
  spotlightHostName,
  timer,
  notice,
  readOnly,
  voiceJoined = false,
  voiceMuted = false,
  voiceCount = 0,
  activeSpeakerName = null,
  roomLocked = false,
  onStopFollowing,
  onTimerChange,
}: {
  syncStatus: SyncStatus;
  collaboratorCount: number;
  followingName: string | null;
  spotlightHostName: string | null;
  timer: TimerSyncState;
  notice: string | null;
  readOnly: boolean;
  voiceJoined?: boolean;
  voiceMuted?: boolean;
  voiceCount?: number;
  activeSpeakerName?: string | null;
  roomLocked?: boolean;
  onStopFollowing?: () => void;
  onTimerChange?: (next: TimerSyncState) => void;
}) {
  const { setSize } = useDynamicIslandSize();
  const [timerPickerOpen, setTimerPickerOpen] = useState(false);
  const [displaySec, setDisplaySec] = useState(timer.remainingSec);

  useEffect(() => {
    if (timer.status !== "running" || !timer.endsAt) {
      setDisplaySec(timer.remainingSec);
      return;
    }
    const tick = () => {
      setDisplaySec(Math.max(0, Math.ceil((timer.endsAt! - Date.now()) / 1000)));
    };
    tick();
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [timer]);

  useEffect(() => {
    if (timerPickerOpen || timer.status !== "idle" || spotlightHostName) {
      setSize("compactLong");
    } else if (followingName || notice || voiceJoined || Boolean(activeSpeakerName)) {
      setSize("compactLong");
    } else if (collaboratorCount > 1 || roomLocked || syncStatus === "local" || syncStatus === "offline") {
      setSize("compact");
    } else {
      setSize("default");
    }
  }, [
    followingName,
    notice,
    collaboratorCount,
    timerPickerOpen,
    timer.status,
    spotlightHostName,
    voiceJoined,
    activeSpeakerName,
    roomLocked,
    syncStatus,
    setSize,
  ]);

  const startTimer = (minutes: number) => {
    const durationSec = minutes * 60;
    onTimerChange?.({
      status: "running",
      durationSec,
      remainingSec: durationSec,
      endsAt: Date.now() + durationSec * 1000,
      startedBy: "Host",
    });
    setTimerPickerOpen(false);
  };

  const hasActiveBanner = Boolean(
    notice ||
      spotlightHostName ||
      timer.status !== "idle" ||
      timerPickerOpen ||
      followingName ||
      voiceJoined ||
      activeSpeakerName ||
      collaboratorCount > 1 ||
      roomLocked,
  );

  if (!hasActiveBanner) {
    return null;
  }

  return (
    <div className="relative flex flex-col items-center">
      <DynamicIsland id="canvas-status-island">
        <DynamicContainer
          key={
            notice ||
            spotlightHostName ||
            followingName ||
            activeSpeakerName ||
            `${timer.status}-${syncStatus}-${collaboratorCount}-${voiceJoined}-${voiceMuted}-${roomLocked}`
          }
        >
          {notice ? (
            <DynamicDiv className="justify-center">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
              <DynamicTitle>{notice}</DynamicTitle>
            </DynamicDiv>
          ) : spotlightHostName ? (
            <DynamicDiv className="justify-center gap-2">
              <Radio className="h-3.5 w-3.5 animate-pulse text-[var(--text-accent)]" />
              <DynamicTitle>Spotlight: {spotlightHostName}</DynamicTitle>
            </DynamicDiv>
          ) : timer.status !== "idle" ? (
            <DynamicDiv className="w-full justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold tabular-nums text-[var(--text-accent)]">
                <Timer className="h-3.5 w-3.5" />
                {formatSeconds(displaySec)}
              </span>
              {!readOnly && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label={timer.status === "running" ? "Pause timer" : "Resume timer"}
                    onClick={() => {
                      if (timer.status === "running") {
                        onTimerChange?.({
                          ...timer,
                          status: "paused",
                          remainingSec: displaySec,
                          endsAt: null,
                        });
                      } else {
                        onTimerChange?.({
                          ...timer,
                          status: "running",
                          endsAt: Date.now() + displaySec * 1000,
                        });
                      }
                    }}
                    className="rounded-full bg-[var(--bg-muted)] p-1 hover:bg-[var(--bg-hover)]"
                  >
                    {timer.status === "running" ? (
                      <Pause className="h-3 w-3" />
                    ) : (
                      <Play className="h-3 w-3" />
                    )}
                  </button>
                  <button
                    type="button"
                    aria-label="Reset timer"
                    onClick={() =>
                      onTimerChange?.({
                        status: "idle",
                        durationSec: 300,
                        remainingSec: 300,
                        endsAt: null,
                        startedBy: null,
                      })
                    }
                    className="rounded-full bg-[var(--bg-muted)] p-1 hover:bg-[var(--bg-hover)]"
                  >
                    <RotateCcw className="h-3 w-3" />
                  </button>
                </div>
              )}
            </DynamicDiv>
          ) : followingName ? (
            <DynamicDiv className="w-full justify-between">
              <span className="flex items-center gap-1.5 text-xs font-medium text-[var(--accent)]">
                <Eye className="h-3.5 w-3.5" />
                Following {followingName}
              </span>
              <button
                type="button"
                onClick={onStopFollowing}
                className="rounded-full bg-[var(--bg-muted)] px-2 py-0.5 text-[10px] font-medium hover:bg-[var(--bg-hover)]"
              >
                Stop
              </button>
            </DynamicDiv>
          ) : voiceJoined || activeSpeakerName ? (
            <DynamicDiv className="justify-center gap-2">
              {voiceMuted && !activeSpeakerName ? (
                <MicOff className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
              ) : (
                <span className="flex h-3.5 items-end gap-0.5" aria-hidden="true">
                  <span className="h-2 w-0.5 animate-pulse rounded-full bg-emerald-500" />
                  <span className="h-3.5 w-0.5 animate-pulse rounded-full bg-emerald-400 [animation-delay:120ms]" />
                  <span className="h-2.5 w-0.5 animate-pulse rounded-full bg-emerald-500 [animation-delay:240ms]" />
                </span>
              )}
              <DynamicTitle data-testid="island-voice-text">
                {activeSpeakerName
                  ? `${activeSpeakerName} speaking`
                  : voiceMuted
                    ? `Mic muted · ${Math.max(1, voiceCount)} in call`
                    : `Voice active · ${Math.max(1, voiceCount)}`}
              </DynamicTitle>
              {roomLocked && (
                <span
                  title="Canvas Locked"
                  className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-amber-500/20 text-amber-500"
                >
                  <Lock className="h-2.5 w-2.5" />
                </span>
              )}
            </DynamicDiv>
          ) : (
            <DynamicDiv className="justify-center gap-2.5">
              {syncStatus === "syncing" || syncStatus === "connecting" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent)]" />
              ) : syncStatus === "offline" ? (
                <CloudOff className="h-3.5 w-3.5 text-amber-500" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
              )}
              <DynamicTitle data-testid="island-status-text">
                {syncStatus === "syncing"
                  ? "Syncing..."
                  : syncStatus === "connecting"
                    ? "Connecting..."
                    : syncStatus === "local" || syncStatus === "offline"
                      ? "Saved on this device"
                      : "Live · Saved"}
              </DynamicTitle>
              {roomLocked && (
                <span
                  data-testid="island-locked-pill"
                  title="Canvas locked by Host"
                  className="inline-flex items-center gap-1 rounded-full bg-amber-500/18 px-1.5 py-0.5 text-[10px] font-semibold text-amber-500"
                >
                  <Lock className="h-2.5 w-2.5" />
                  Locked
                </span>
              )}
              {collaboratorCount > 1 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-active-tool)] px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-[var(--text-accent)]">
                  <Users className="h-3 w-3" />
                  {collaboratorCount}
                </span>
              )}
              {!readOnly && (
                <button
                  type="button"
                  title="Workshop Timer"
                  data-testid="open-timer-btn"
                  onClick={() => setTimerPickerOpen((v) => !v)}
                  className="rounded-full p-1 text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--accent)]"
                >
                  <Timer className="h-3.5 w-3.5" />
                </button>
              )}
            </DynamicDiv>
          )}
        </DynamicContainer>
      </DynamicIsland>

      {timerPickerOpen && !readOnly && (
        <div className="mt-1.5 flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] shadow-[var(--shadow-popover)]">
          <span className="px-1 font-medium text-[var(--text-secondary)]">Timer:</span>
          {[2, 5, 10].map((mins) => (
            <button
              key={mins}
              type="button"
              onClick={() => startTimer(mins)}
              className="rounded-md bg-[var(--bg-muted)] px-2 py-0.5 font-semibold tabular-nums text-[var(--text-primary)] hover:bg-[var(--bg-active-tool)] hover:text-[var(--accent)]"
            >
              {mins}m
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function CanvasDynamicIsland(props: {
  syncStatus: SyncStatus;
  collaboratorCount: number;
  followingName: string | null;
  spotlightHostName: string | null;
  timer: TimerSyncState;
  notice: string | null;
  readOnly: boolean;
  voiceJoined?: boolean;
  voiceMuted?: boolean;
  voiceCount?: number;
  activeSpeakerName?: string | null;
  roomLocked?: boolean;
  onStopFollowing?: () => void;
  onTimerChange?: (next: TimerSyncState) => void;
}) {
  return (
    <DynamicIslandProvider initialSize="default">
      <DynamicIslandStatusInner {...props} />
    </DynamicIslandProvider>
  );
}
