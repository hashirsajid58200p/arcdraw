"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Cloud,
  Code2,
  Cpu,
  Crosshair,
  Database,
  FileCode2,
  GitBranch,
  HardDrive,
  Headphones,
  Lock,
  MessageSquare,
  Mic,
  MicOff,
  MousePointer2,
  Radio,
  ShieldCheck,
  Unlock,
} from "lucide-react";
import { AiProviderIcon } from "@/components/brand";
import { exportSceneToSvgString } from "@/engine";
import { BOARD_TEMPLATES } from "@/lib/templatesCatalog";

const CHAT_NODES = [
  { id: "gw", label: "API Gateway", sub: "Auth & rate limiting" },
  { id: "kafka", label: "Event Queue", sub: "Order notifications" },
  { id: "pg", label: "Primary DB", sub: "Main storage" },
] as const;

const CHAPTER_BLUEPRINT_IDS = [
  { id: "tpl-event-microservices", shortLabel: "Microservices" },
  { id: "tpl-ai-rag-agent", shortLabel: "AI RAG" },
  { id: "tpl-multi-tenant-erd", shortLabel: "Multi-Tenant ERD" },
] as const;

/* Minimalist monochrome glyphs matching vapi.ai / tldraw.dev restraint */
function LayersGlyph() {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-4 w-4">
      <rect x="3" y="8" width="9" height="9" rx="1.5" />
      <circle cx="13" cy="7" r="4.5" />
    </svg>
  );
}

function VoiceGlyph() {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-4 w-4">
      <path d="M10 3a2.5 2.5 0 0 1 2.5 2.5v4a2.5 2.5 0 0 1-5 0v-4A2.5 2.5 0 0 1 10 3Z" />
      <path d="M5 9.5a5 5 0 0 0 10 0M10 14.5V17" strokeLinecap="round" />
    </svg>
  );
}

function ChatGlyph() {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-4 w-4">
      <path
        d="M4 5.5A2.5 2.5 0 0 1 6.5 3h7A2.5 2.5 0 0 1 16 5.5v5a2.5 2.5 0 0 1-2.5 2.5H9l-3.5 3v-3H6.5A2.5 2.5 0 0 1 4 10.5v-5Z"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function LockGlyph() {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-4 w-4">
      <rect x="4" y="9" width="12" height="8" rx="2" />
      <path d="M7 9V6.5a3 3 0 0 1 6 0V9" strokeLinecap="round" />
    </svg>
  );
}

function ConnectorGlyph() {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-4 w-4">
      <path d="M3 15V10a2 2 0 0 1 2-2h10" strokeLinecap="round" />
      <path d="m12 5 3 3-3 3" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="3" cy="15" r="1.5" fill="currentColor" />
    </svg>
  );
}

function CodeGlyph() {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-4 w-4">
      <path d="M7 6 3 10l4 4M13 6l4 4-4 4M11 4l-2 12" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ExportGlyph() {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-4 w-4">
      <path d="M10 3v9m0 0-3-3m3 3 3-3M4 14v2a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Theme-native studio showcase frame (zero muddy background photos breaking Light/Dark parity).
 * Uses subtle calibrated drafting dots inside a prominent hairline container framing the live UI.
 */
function StudioStage({
  theme,
  testId,
  children,
}: {
  theme: "light" | "dark";
  testId: string;
  children: React.ReactNode;
}) {
  return (
    <div
      data-testid={testId}
      style={{
        backgroundImage:
          theme === "dark"
            ? "radial-gradient(rgba(255,255,255,0.14) 1px, transparent 1px)"
            : "radial-gradient(rgba(9,9,11,0.12) 1px, transparent 1px)",
        backgroundSize: "18px 18px",
      }}
      className="relative overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 shadow-[var(--shadow-island)] sm:p-6"
    >
      <div className="relative z-10 overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-popover)]">
        {children}
      </div>
    </div>
  );
}

export function StudioSections({ theme = "light" }: { theme?: "light" | "dark" }) {
  const [voiceActive, setVoiceActive] = useState(true);
  const [muted, setMuted] = useState(false);
  const [locked, setLocked] = useState(false);
  const [guestRole, setGuestRole] = useState<"editor" | "viewer">("editor");
  const [focusedNode, setFocusedNode] = useState<string>("gw");
  const [activeBlueprintId, setActiveBlueprintId] = useState<string>(CHAPTER_BLUEPRINT_IDS[0].id);
  const [hoveredEcosystem, setHoveredEcosystem] = useState<{
    name: string;
    detail: string;
  } | null>(null);

  const guestCanEdit = !locked && guestRole === "editor";

  const chapterBlueprints = useMemo(() => {
    const map: Record<string, { title: string; count: number; dataUrl: string }> = {};
    for (const meta of CHAPTER_BLUEPRINT_IDS) {
      const tpl = BOARD_TEMPLATES.find((t) => t.id === meta.id);
      if (!tpl) continue;
      const els = tpl.buildElements();
      const svg = exportSceneToSvgString({
        elements: els,
        theme,
        transparentBackground: true,
        padding: 18,
      });
      map[meta.id] = {
        title: tpl.title,
        count: els.length,
        dataUrl: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
      };
    }
    return map;
  }, [theme]);

  const currentBlueprint = chapterBlueprints[activeBlueprintId] ?? chapterBlueprints[CHAPTER_BLUEPRINT_IDS[0].id];

  return (
    <>
      {/* Chapter 2: Alternating Vapi.ai / Plane.so Visual Explainer Chapters */}
      <section id="workflows" className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="mx-auto max-w-6xl space-y-24 px-6 py-24">
          {/* Chapter A: Copy Left · Warm Copper Voice & Host Lock Stage Right */}
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="space-y-4 lg:col-span-5">
              <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] text-[var(--text-primary)]">
                <VoiceGlyph />
              </div>
              <h2 className="text-balance text-2xl font-medium tracking-[-0.03em] text-[var(--text-primary)] sm:text-4xl sm:leading-[1.12]">
                Speak inside the board. Lock on command.
              </h2>
              <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                Start an audio-only WebRTC huddle right inside any room — spatial speaking rings light
                up on active avatars and live cursors so everyone follows who is pointing.
              </p>
              <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                Switch the entire canvas between open co-editing and Host-Locked View Mode in one
                click without kicking anyone out or reloading.
              </p>
              <div className="pt-1">
                <Link
                  href="/board?id=sandbox"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)] hover:text-[var(--text-accent)]"
                >
                  Open studio controls
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7">
              <StudioStage theme={theme} testId="stage-voice-lock">
                {/* Theme-Native Room Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 sm:px-5">
                  <div className="flex items-center gap-2.5">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    <span className="text-xs font-semibold text-[var(--text-primary)]">
                      Live Room · Huddle
                    </span>
                    <span className="text-[11px] font-medium tabular-nums text-[var(--text-muted)]">
                      2 active
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="demo-voice-toggle"
                      onClick={() => setVoiceActive((v) => !v)}
                      className={`t-interactive inline-flex h-7 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-medium ${
                        voiceActive
                          ? "border-emerald-500/45 bg-emerald-500/12 text-emerald-600 dark:text-emerald-300"
                          : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
                      }`}
                    >
                      <Headphones className="h-3 w-3" />
                      {voiceActive ? "Voice On" : "Join Voice"}
                    </button>

                    {voiceActive && (
                      <button
                        type="button"
                        data-testid="demo-mute-toggle"
                        onClick={() => setMuted((m) => !m)}
                        aria-label={muted ? "Unmute" : "Mute"}
                        className={`t-interactive flex h-7 w-7 items-center justify-center rounded-lg border ${
                          muted
                            ? "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)]"
                            : "border-emerald-500/50 bg-emerald-600 text-white"
                        }`}
                      >
                        {muted ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                      </button>
                    )}

                    <button
                      type="button"
                      data-testid="demo-lock-toggle"
                      onClick={() => setLocked((l) => !l)}
                      className={`t-interactive inline-flex h-7 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-medium ${
                        locked
                          ? "border-amber-500/50 bg-amber-500/15 text-amber-700 dark:text-amber-300"
                          : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
                      }`}
                    >
                      {locked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                      {locked ? "Locked" : "Unlocked"}
                    </button>

                    <button
                      type="button"
                      data-testid="demo-role-switch"
                      onClick={() => setGuestRole((r) => (r === "editor" ? "viewer" : "editor"))}
                      className="t-interactive inline-flex h-7 items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)]"
                    >
                      Guest: {guestRole === "editor" ? "Editor" : "Viewer"}
                    </button>
                  </div>
                </div>

                {/* Theme-Native Canvas Stage */}
                <div className="relative flex min-h-[264px] flex-col items-center justify-center gap-7 bg-[var(--bg-canvas)] px-5 py-9">
                  <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-5">
                    <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 py-3.5">
                      <p className="text-xs font-semibold text-[var(--text-primary)]">Client Canvas</p>
                      <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">Instant local ink</p>
                    </div>

                    <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
                      <span className="h-px w-8 bg-[var(--border-strong)]" />
                      <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-accent)]">
                        Realtime Sync
                      </span>
                      <span className="h-px w-8 bg-[var(--border-strong)]" />
                    </div>

                    <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 py-3.5">
                      <p className="text-xs font-semibold text-[var(--text-primary)]">Shared Room</p>
                      <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">Saved per board</p>
                    </div>
                  </div>

                  {/* Live Spatial Status Strip */}
                  <div className="flex flex-wrap items-center justify-center gap-4 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-1.5 text-xs">
                    <span className="inline-flex items-center gap-2 text-[var(--text-secondary)]">
                      <span
                        className={`flex h-5 w-5 items-center justify-center rounded-full bg-[#EB9B16] text-[10px] font-bold text-black ${
                          voiceActive && !muted
                            ? "ring-2 ring-emerald-500 ring-offset-2 ring-offset-[var(--bg-surface)]"
                            : ""
                        }`}
                      >
                        H
                      </span>
                      <MousePointer2 className="h-3.5 w-3.5 fill-[#EB9B16] text-[#EB9B16]" />
                      <span className="font-medium text-[var(--text-primary)]">Host</span>
                      <span className="text-[var(--text-muted)]">
                        {voiceActive && !muted
                          ? "Speaking in huddle"
                          : voiceActive
                            ? "Mic muted"
                            : "Voice off"}
                      </span>
                    </span>
                    <span className="h-3 w-px bg-[var(--border-subtle)]" />
                    <span className="text-[11px] text-[var(--text-secondary)]">
                      Guest:{" "}
                      <strong className="font-semibold text-[var(--text-primary)]">
                        {guestCanEdit
                          ? "Can edit live"
                          : locked
                            ? "View only (Host locked)"
                            : "View only"}
                      </strong>
                    </span>
                  </div>
                </div>
              </StudioStage>
            </div>
          </div>

          {/* Chapter B: Split Topology + Borderless Room Chat Left · Copy Right */}
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="order-2 lg:order-1 lg:col-span-7">
              <StudioStage theme={theme} testId="stage-room-chat">
                <div className="grid min-h-[300px] grid-cols-1 bg-[var(--bg-canvas)] sm:grid-cols-[1.15fr_0.85fr]">
                  {/* Left Topology Stage */}
                  <div className="flex flex-col justify-between border-b border-[var(--border-subtle)] p-5 sm:border-b-0 sm:border-r">
                    <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                      <span className="font-medium text-[var(--text-primary)]">Edge Order Pipeline</span>
                      <span>Click a node to focus</span>
                    </div>

                    <div className="my-5 space-y-2.5">
                      {CHAT_NODES.map((node) => {
                        const active = focusedNode === node.id;
                        return (
                          <button
                            key={node.id}
                            type="button"
                            onClick={() => setFocusedNode(node.id)}
                            className={`t-interactive flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left ${
                              active
                                ? "border-[#EB9B16] bg-[var(--bg-active-tool)] ring-1 ring-[#EB9B16]/40"
                                : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]"
                            }`}
                          >
                            <div>
                              <p className="text-xs font-semibold text-[var(--text-primary)]">{node.label}</p>
                              <p className="text-[11px] text-[var(--text-muted)]">{node.sub}</p>
                            </div>
                            <span
                              className={`h-2 w-2 rounded-full ${
                                active ? "bg-[#EB9B16]" : "bg-[var(--border-strong)]"
                              }`}
                            />
                          </button>
                        );
                      })}
                    </div>

                    <p className="text-[11px] text-[var(--text-muted)]">
                      Selected:{" "}
                      <span className="font-medium text-[var(--text-accent)]">
                        @{CHAT_NODES.find((n) => n.id === focusedNode)?.label}
                      </span>
                    </p>
                  </div>

                  {/* Right Borderless Persistent Transcript */}
                  <div className="flex flex-col justify-between bg-[var(--bg-surface)] p-4 sm:p-5">
                    <div>
                      <div className="mb-3 flex items-center justify-between border-b border-[var(--border-subtle)] pb-2 text-xs">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                          <MessageSquare className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                          Room Chat
                        </span>
                        <span className="text-[11px] font-medium text-emerald-500">Live sync</span>
                      </div>

                      <div className="space-y-3 text-xs">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-600 text-[10px] font-semibold text-white">
                              M
                            </span>
                            <span className="font-semibold text-[var(--text-primary)]">Maya</span>
                            <span className="text-[11px] tabular-nums text-[var(--text-muted)]">03:04</span>
                          </div>
                          <div className="mt-1 space-y-1.5 pl-7 text-[var(--text-secondary)]">
                            <p className="leading-relaxed">
                              Pinned the three hot paths — click a node tag to jump there:
                            </p>
                            <div className="flex flex-wrap gap-1.5 pt-0.5">
                              {CHAT_NODES.map((node) => (
                                <button
                                  key={node.id}
                                  type="button"
                                  data-testid={`demo-jump-${node.id}`}
                                  onClick={() => setFocusedNode(node.id)}
                                  className={`t-interactive inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium ${
                                    focusedNode === node.id
                                      ? "bg-[var(--bg-active-tool)] text-[var(--text-accent)]"
                                      : "bg-[var(--bg-muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                                  }`}
                                >
                                  <Crosshair className="h-2.5 w-2.5" />@{node.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>

                        <div>
                          <div className="flex items-center gap-2">
                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-teal-600 text-[10px] font-semibold text-white">
                              L
                            </span>
                            <span className="font-semibold text-[var(--text-primary)]">Liam</span>
                            <span className="text-[11px] tabular-nums text-[var(--text-muted)]">03:05</span>
                          </div>
                          <div className="mt-1 pl-7 text-[var(--text-secondary)]">
                            <p>Queue backpressure looks clean now.</p>
                            <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-[var(--bg-muted)] px-2 py-0.5 text-[11px] tabular-nums text-[var(--text-primary)]">
                              👍 <span>2</span>
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-[11px] text-[var(--text-muted)]">
                      Late joiners sync full thread &amp; @Node links...
                    </div>
                  </div>
                </div>
              </StudioStage>
            </div>

            <div className="order-1 space-y-4 lg:order-2 lg:col-span-5">
              <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] text-[var(--text-primary)]">
                <ChatGlyph />
              </div>
              <h2 className="text-balance text-2xl font-medium tracking-[-0.03em] text-[var(--text-primary)] sm:text-4xl sm:leading-[1.12]">
                Discuss right where you draw.
              </h2>
              <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                Stop losing architecture decisions in scattered external chat tabs. Pin any selected
                shape to a room message so teammates click <span className="font-medium text-[var(--text-primary)]">@Node</span> and pan straight to it.
              </p>
              <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                Conversations persist inside each room&apos;s Durable Object SQLite log — anyone
                joining later gets the complete visual and chat context immediately.
              </p>
            </div>
          </div>

          {/* Chapter C: Copy Left · Interactive Blueprint Stage Right */}
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="space-y-4 lg:col-span-5">
              <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] text-[var(--text-primary)]">
                <LayersGlyph />
              </div>
              <h2 className="text-balance text-2xl font-medium tracking-[-0.03em] text-[var(--text-primary)] sm:text-4xl sm:leading-[1.12]">
                Start with real system architecture.
              </h2>
              <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                Launch 12 detailed 20–35 node engineering blueprints — event-driven microservices,
                AI RAG pipelines, multi-tenant ERDs, and WebRTC meshes — every preview matches the
                canvas 1:1.
              </p>
              <div className="pt-1">
                <Link
                  href="/templates"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)] hover:text-[var(--text-accent)]"
                >
                  Explore all {BOARD_TEMPLATES.length} blueprints
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7">
              <StudioStage theme={theme} testId="stage-blueprints">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 sm:px-5">
                  <div className="flex flex-wrap items-center gap-1">
                    {CHAPTER_BLUEPRINT_IDS.map((item) => {
                      const active = activeBlueprintId === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          data-testid={`chapter-blueprint-tab-${item.id}`}
                          onClick={() => setActiveBlueprintId(item.id)}
                          className={`t-interactive rounded-lg px-2.5 py-1 text-[11px] font-medium ${
                            active
                              ? "bg-[var(--bg-active-tool)] text-[var(--text-accent)]"
                              : "text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          {item.shortLabel}
                        </button>
                      );
                    })}
                  </div>

                  {currentBlueprint && (
                    <Link
                      href={`/board?id=live-${activeBlueprintId.slice(4, 10)}&template=${encodeURIComponent(activeBlueprintId)}`}
                      className="inline-flex items-center gap-1 text-[11px] font-medium tabular-nums text-[var(--text-secondary)] hover:text-[var(--text-accent)]"
                    >
                      {currentBlueprint.count} nodes · Launch
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  )}
                </div>

                <div className="flex h-[270px] items-center justify-center bg-[var(--bg-canvas)] p-4">
                  {currentBlueprint && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={currentBlueprint.dataUrl}
                      alt={currentBlueprint.title}
                      className="max-h-full max-w-full object-contain"
                    />
                  )}
                </div>
              </StudioStage>
            </div>
          </div>
        </div>
      </section>

      {/* Chapter 3: Full-Bleed True-Black (#000000) Open Ecosystem Integration Grid */}
      <section
        id="ecosystem"
        data-testid="ecosystem-band"
        className="border-b border-white/20 bg-[#000000] text-white"
      >
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-6 py-24 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <p className="text-xs font-medium text-zinc-400">
              Open ecosystem
            </p>
            <h2 className="text-balance text-3xl font-medium tracking-[-0.03em] text-white sm:text-4xl sm:leading-[1.1]">
              Multi-provider &amp; edge-native by design.
            </h2>
            <p className="max-w-md text-sm leading-relaxed text-zinc-400">
              Switch seamlessly between OpenAI, Anthropic, Gemini, and your own BYOK keys while
              syncing rooms on Cloudflare Durable Objects and WebRTC.
            </p>
            <div className="pt-2">
              <Link
                href="/board?id=sandbox"
                className="t-interactive inline-flex h-10 items-center gap-2 rounded-lg border border-white/25 bg-transparent px-4 text-xs font-medium text-white hover:border-white hover:bg-white hover:text-black"
              >
                Open Canvas Studio
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="grid grid-cols-4 gap-3 sm:grid-cols-6">
              {[
                {
                  name: "OpenAI",
                  detail: "GPT diagram generation & structured flow synthesis",
                  icon: <AiProviderIcon provider="openai" className="h-6 w-6 text-white" />,
                },
                {
                  name: "Anthropic",
                  detail: "Claude architecture & clean layout reasoning",
                  icon: <AiProviderIcon provider="anthropic" className="h-6 w-6 text-white" />,
                },
                {
                  name: "Gemini",
                  detail: "Multi-modal system & sequence drafting",
                  icon: <AiProviderIcon provider="gemini" className="h-6 w-6" />,
                },
                {
                  name: "Cloudflare Workers",
                  detail: "Edge HTTP API & static bundle served < 3 MiB",
                  icon: <Cloud className="h-5 w-5 text-[#F38020]" />,
                },
                {
                  name: "Durable Objects",
                  detail: "Per-room SQLite state & WebSocket hibernation",
                  icon: <Cpu className="h-5 w-5 text-amber-400" />,
                },
                {
                  name: "WebRTC Audio",
                  detail: "Audio-only room voice huddles with speaking rings",
                  icon: <Radio className="h-5 w-5 text-emerald-400" />,
                },
                {
                  name: "Mermaid Import",
                  detail: "Convert Mermaid specs into live editable nodes",
                  icon: <GitBranch className="h-5 w-5 text-sky-400" />,
                },
                {
                  name: "TypeScript AST",
                  detail: "Native syntax-highlighted code blocks inside canvas",
                  icon: <Code2 className="h-5 w-5 text-blue-400" />,
                },
                {
                  name: "SQL Schema",
                  detail: "ERD tables & persistent DDL snippets",
                  icon: <Database className="h-5 w-5 text-violet-400" />,
                },
                {
                  name: "Vector SVG",
                  detail: "1:1 pixel-accurate SVG & HiDPI PNG export",
                  icon: <FileCode2 className="h-5 w-5 text-zinc-200" />,
                },
                {
                  name: "IndexedDB Drafts",
                  detail: "Zero-latency offline local canvas persistence",
                  icon: <HardDrive className="h-5 w-5 text-zinc-300" />,
                },
                {
                  name: "OAuth 2.0 & Locks",
                  detail: "GitHub/Google auth plus live Viewer/Editor roles",
                  icon: <ShieldCheck className="h-5 w-5 text-amber-300" />,
                },
              ].map((tile) => {
                const isActive = hoveredEcosystem?.name === tile.name;
                return (
                  <button
                    key={tile.name}
                    type="button"
                    aria-label={`${tile.name}: ${tile.detail}`}
                    title={`${tile.name} — ${tile.detail}`}
                    onMouseEnter={() => setHoveredEcosystem(tile)}
                    onFocus={() => setHoveredEcosystem(tile)}
                    onMouseLeave={() => setHoveredEcosystem(null)}
                    className={`flex h-16 items-center justify-center rounded-xl border transition-all sm:h-20 ${
                      isActive
                        ? "border-white/45 bg-[#000000] scale-[1.03]"
                        : "border-white/20 bg-[#000000] hover:border-white/40"
                    }`}
                  >
                    {tile.icon}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex min-h-5 items-center justify-between text-xs">
              <span className="text-zinc-400">
                {hoveredEcosystem ? (
                  <>
                    <strong className="font-semibold text-white">{hoveredEcosystem.name}</strong>
                    {" — "}
                    {hoveredEcosystem.detail}
                  </>
                ) : (
                  "Select or hover an icon to see how it fits in your workflow"
                )}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Chapter 4: Asymmetric Capabilities Grid */}
      <section id="capabilities" className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-12 px-6 py-24 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-4">
            <p className="text-xs font-medium text-[var(--text-muted)]">
              Built for teams
            </p>
            <h2 className="text-balance text-2xl font-medium tracking-[-0.03em] text-[var(--text-primary)] sm:text-4xl sm:leading-[1.1]">
              Everything a modern canvas needs.
            </h2>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              Hand-drawn drafting speed paired with multiplayer rooms and vector exports.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-x-10 gap-y-10 sm:grid-cols-2 lg:col-span-8">
            {[
              {
                icon: LayersGlyph,
                title: "RoughJS & CAD Ink",
                body: "Switch effortlessly between hand-drawn charcoal strokes and crisp architectural geometry.",
              },
              {
                icon: VoiceGlyph,
                title: "Audio-Only Voice Huddles",
                body: "Speak over WebRTC directly inside shared rooms with spatial speaking rings on avatars.",
              },
              {
                icon: LockGlyph,
                title: "Host Lock & Live Roles",
                body: "Lock the canvas or promote guests between Viewer and Editor without reloading the tab.",
              },
              {
                icon: ConnectorGlyph,
                title: "4-Side Smart Arrows",
                body: "Snap orthogonal elbows and quadratic connectors onto any box edge with midpoint pills.",
              },
              {
                icon: CodeGlyph,
                title: "Syntax Code Nodes",
                body: "Embed formatted TypeScript, SQL, JSON, and Mermaid cards alongside system topologies.",
              },
              {
                icon: ExportGlyph,
                title: "Vector SVG & High-DPI PNG",
                body: "Inspect live SVG previews before exporting clean transparent or obsidian dark-mode assets.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="space-y-2">
                  <div className="flex items-center gap-2.5 text-[var(--text-primary)]">
                    <span className="text-[var(--text-muted)]">
                      <Icon />
                    </span>
                    <h3 className="text-sm font-semibold">{item.title}</h3>
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{item.body}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
