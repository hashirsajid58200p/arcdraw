"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  Copy,
  Crosshair,
  Eye,
  Headphones,
  Lock,
  MessageSquare,
  Mic,
  MicOff,
  PhoneOff,
  Radio,
  RefreshCw,
  Send,
  Unlock,
} from "lucide-react";
import type { ArrowElement, CanvasElement, TextElement } from "@unamed/shared";
import { createElement, renderStaticScene, setupHiDPICanvas } from "@/engine";

const SHAPE_TARGETS = [
  { id: "hero", label: "Hero Header", hint: "Updated spacing" },
  { id: "flow", label: "Product Flow", hint: "2 steps left" },
  { id: "notes", label: "Launch Checklist", hint: "Ready for review" },
] as const;

/**
 * Taskglass-style bento showcase frame: soft studio plate holding a crisp cropped UI window.
 */
function BentoPlate({
  theme,
  testId,
  children,
}: {
  theme: "light" | "dark";
  testId?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      data-testid={testId}
      className={`flex h-full flex-col overflow-hidden rounded-3xl border p-4 shadow-[var(--shadow-island)] backdrop-blur-md sm:p-6 ${
        theme === "dark"
          ? "border-[var(--border-subtle)] bg-[radial-gradient(ellipse_at_top,#16161a_0%,#09090b_75%)]"
          : "border-zinc-200/90 bg-[radial-gradient(ellipse_85%_60%_at_50%_0%,rgba(235,155,22,0.08)_0%,rgba(255,255,255,0.94)_62%,#FFFFFF_100%)]"
      }`}
    >
      <div className="flex flex-1 flex-col overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[0_20px_48px_-14px_rgba(9,9,11,0.16)] dark:shadow-[0_20px_48px_-14px_rgba(0,0,0,0.8)]">
        {children}
      </div>
    </div>
  );
}

function InstantSketchPreview({
  theme,
  roughness,
}: {
  theme: "light" | "dark";
  roughness: 0 | 1;
}) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    const buildElements = (): CanvasElement[] => {
      const makeNode = (
        kind: "rectangle" | "ellipse",
        x: number,
        y: number,
        w: number,
        h: number,
        label: string,
        bg: string,
        stroke: string,
      ): [CanvasElement, TextElement] => {
        const el = createElement(kind, { x, y, width: w, height: h });
        el.backgroundColor = bg;
        el.strokeColor = stroke;
        el.roughness = roughness;
        const txt = createElement("text", { x, y, width: w, height: h, text: label }) as TextElement;
        txt.containerId = el.id;
        txt.fontSize = 13;
        txt.textAlign = "center";
        txt.verticalAlign = "middle";
        txt.autoResize = false;
        el.boundElements = [{ id: txt.id, type: "text" }];
        return [el, txt];
      };

      const link = (from: CanvasElement, to: CanvasElement, color: string): ArrowElement => {
        const fx = from.x + from.width + 6;
        const fy = from.y + from.height / 2;
        const tx = to.x - 6;
        const ty = to.y + to.height / 2;
        const a = createElement("arrow", {
          x: fx,
          y: fy,
          width: Math.abs(tx - fx),
          height: Math.abs(ty - fy),
          points: [
            [0, 0],
            [tx - fx, ty - fy],
          ],
        }) as ArrowElement;
        a.strokeColor = color;
        a.roughness = roughness;
        return a;
      };

      const [s1, t1] = makeNode("rectangle", 24, 42, 132, 60, "Open /board", "#FEF3C7", "#09090B");
      const [s2, t2] = makeNode("rectangle", 204, 42, 136, 60, "Sketch Flow", "#EFF6FF", "#2563EB");
      const [s3, t3] = makeNode("ellipse", 388, 42, 138, 60, "Export / Live", "#ECFDF5", "#059669");

      const note = createElement("sticky", {
        x: 164,
        y: 138,
        width: 214,
        height: 84,
        text: "Auto-saved in browser.\nZero account walls.",
      });
      note.backgroundColor = "#FEF3C7";

      return [s1, t1, s2, t2, s3, t3, link(s1, s2, "#09090B"), link(s2, s3, "#EB9B16"), note];
    };

    const draw = () => {
      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      const { dpr } = setupHiDPICanvas(canvas, w, h);
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const zoom = Math.min(1, Math.max(0.55, (w - 32) / 550));
      const scrollX = w / (2 * zoom) - 275;
      const scrollY = h / (2 * zoom) - 134;

      renderStaticScene(ctx, buildElements(), {
        viewport: { scrollX, scrollY, zoom },
        cssWidth: w,
        cssHeight: h,
        dpr,
        theme,
        gridEnabled: true,
        gridSize: 20,
      });
    };

    draw();
    if (typeof document !== "undefined" && "fonts" in document) {
      void document.fonts.load('500 13px "Virgil"').then(draw).catch(() => {});
    }
    window.addEventListener("resize", draw);
    return () => window.removeEventListener("resize", draw);
  }, [theme, roughness]);

  return (
    <div ref={wrapRef} className="relative h-[245px] w-full bg-[var(--bg-canvas)]">
      <canvas ref={canvasRef} className="absolute inset-0 block" />
      <span
        title="Saving locally in your browser"
        className="absolute bottom-3 right-3 inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 shadow-xs"
      >
        <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-emerald-500/25" />
      </span>
    </div>
  );
}

export function StudioSections({ theme = "light" }: { theme?: "light" | "dark" }) {
  const [copiedLink, setCopiedLink] = useState<"watch" | "edit" | null>(null);
  const [watchOnlyDemo, setWatchOnlyDemo] = useState(false);
  const [boardLocked, setBoardLocked] = useState(false);
  const [demoRoomId, setDemoRoomId] = useState("live-kx9p-m4qa-z2wb");
  const [focusedShape, setFocusedShape] = useState<(typeof SHAPE_TARGETS)[number]["id"]>("flow");
  const [voiceMode, setVoiceMode] = useState<"idle" | "mic" | "muted" | "listening">("mic");
  const [previewRoughness, setPreviewRoughness] = useState<0 | 1>(1);
  const [chatDraft, setChatDraft] = useState("");
  const [chatReplies, setChatReplies] = useState<Array<{ id: string; text: string }>>([]);

  const sendDemoChat = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatDraft.trim();
    if (!trimmed) return;
    setChatReplies((prev) => [...prev.slice(-1), { id: `${Date.now()}`, text: trimmed }]);
    setChatDraft("");
  };

  const rotateDemoRoom = () => {
    const seg = () => Math.random().toString(36).slice(2, 6);
    setDemoRoomId(`live-${seg()}-${seg()}-${seg()}`);
  };

  const copyDemoLink = (kind: "watch" | "edit") => {
    setCopiedLink(kind);
    setTimeout(() => setCopiedLink((prev) => (prev === kind ? null : prev)), 1500);
  };

  return (
    <>
      {/* Section 2: Instant & Local */}
      <section id="instant" className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-6 py-20 lg:grid-cols-12 lg:gap-12">
          <div className="space-y-4 lg:col-span-5">
            <h2 className="text-balance text-2xl font-semibold tracking-[-0.03em] text-[var(--text-primary)] sm:text-4xl sm:leading-[1.12]">
              Open and draw.
              <span className="mt-1 block text-[var(--text-secondary)]">
                Instant on your device.
              </span>
            </h2>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              Start sketching on a blank board the moment you visit. Everything saves locally in your
              browser, ready to export as JSON, SVG, or PNG anytime.
            </p>
            <div className="pt-1">
              <Link
                href="/board?id=sandbox"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)] hover:text-[var(--text-accent)]"
              >
                Start drawing now
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7">
            <BentoPlate theme={theme} testId="bento-instant-local">
              {/* Crisp macOS + Style toggle header */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5">
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5" aria-hidden="true">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#FF5F57] ring-1 ring-black/10" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#FEBC2E] ring-1 ring-black/10" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#28C840] ring-1 ring-black/10" />
                  </div>
                  <span className="text-xs font-semibold tracking-tight text-[var(--text-primary)]">
                    User Journey
                  </span>
                </div>

                <div className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-0.5">
                  {(
                    [
                      { label: "Sketch", val: 1 },
                      { label: "Clean", val: 0 },
                    ] as const
                  ).map((mode) => (
                    <button
                      key={mode.label}
                      type="button"
                      onClick={() => setPreviewRoughness(mode.val)}
                      className={`t-interactive rounded-md px-2.5 py-1 text-[11px] font-medium ${
                        previewRoughness === mode.val
                          ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                          : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              </div>

              <InstantSketchPreview theme={theme} roughness={previewRoughness} />
            </BentoPlate>
          </div>
        </div>
      </section>

      {/* Section 3: Go live with one link (Reverse split layout: Interactive Room Console left + Steps right) */}
      <section id="live" className="border-b border-[var(--border-subtle)] bg-[var(--bg-app)]">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-6 py-20 lg:grid-cols-12 lg:gap-12">
          {/* Left: Unified Live Room Console (no duplicate sketch canvas) */}
          <div className="order-2 lg:order-1 lg:col-span-7">
            <BentoPlate theme={theme} testId="bento-go-live">
              {/* Top Live Header + Host Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 sm:px-5">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                    LIVE
                  </span>
                  <span className="font-mono text-xs text-[var(--text-secondary)]">
                    {demoRoomId}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="demo-lock-toggle"
                    onClick={() => setBoardLocked((v) => !v)}
                    className={`t-interactive inline-flex h-7 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-medium ${
                      boardLocked
                        ? "border-amber-500/45 bg-amber-500/15 text-amber-700 dark:text-amber-300"
                        : "border-[var(--border-subtle)] bg-[var(--bg-app)] text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
                    }`}
                  >
                    {boardLocked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                    {boardLocked ? "Board locked" : "Guests can edit"}
                  </button>
                </div>
              </div>

              <div className="space-y-4 bg-[var(--bg-surface)] p-4 sm:p-5">
                {/* Unique Meet-style link share bar */}
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] p-1.5">
                    <div className="flex-1 truncate px-2.5 font-mono text-xs text-[var(--text-secondary)]">
                      {watchOnlyDemo
                        ? `arcdraw.app/board?id=${demoRoomId}&mode=view`
                        : `arcdraw.app/board?id=${demoRoomId}`}
                    </div>
                    <button
                      type="button"
                      onClick={rotateDemoRoom}
                      title="Generate new unique room link"
                      aria-label="Generate new unique room link"
                      className="t-interactive flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => copyDemoLink("edit")}
                      className="t-interactive inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 text-xs font-semibold text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)]"
                    >
                      {copiedLink === "edit" ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          Copy link
                        </>
                      )}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setWatchOnlyDemo((v) => !v)}
                    className="flex w-full items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3.5 py-2 text-left transition hover:bg-[var(--bg-muted)]"
                  >
                    <span className="flex items-center gap-2 text-xs font-medium text-[var(--text-primary)]">
                      <Eye className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                      Watch-only link
                    </span>
                    <span
                      className={`inline-flex h-5 w-9 items-center rounded-full p-0.5 transition-colors ${
                        watchOnlyDemo ? "bg-[var(--accent)]" : "bg-[var(--border-strong)]"
                      }`}
                    >
                      <span
                        className={`h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                          watchOnlyDemo ? "translate-x-4" : "translate-x-0"
                        }`}
                      />
                    </span>
                  </button>
                </div>

                {/* Live Guest Permissions & Room Presence Feed */}
                <div
                  data-testid="bento-live-cursors"
                  className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)]"
                >
                  {[
                    {
                      initial: "M",
                      name: "Maya",
                      color: "#D97706",
                      meta: "Host · Always can edit",
                      badge: "Host",
                      badgeTone: "bg-[var(--bg-active-tool)] text-[var(--text-accent)]",
                      micOn: true,
                    },
                    {
                      initial: "L",
                      name: "Liam",
                      color: "#0D9488",
                      meta: boardLocked ? "Blocked by host lock" : "Drawing on canvas",
                      badge: boardLocked ? "Watch only" : "Can draw",
                      badgeTone: boardLocked
                        ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                        : "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
                      micOn: true,
                    },
                    {
                      initial: "N",
                      name: "Noah",
                      color: "#2563EB",
                      meta: watchOnlyDemo || boardLocked ? "Viewing live updates" : "Joined via link",
                      badge: watchOnlyDemo || boardLocked ? "Watch only" : "Can draw",
                      badgeTone:
                        watchOnlyDemo || boardLocked
                          ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                          : "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
                      micOn: false,
                    },
                  ].map((peer) => (
                    <div key={peer.name} className="flex items-center justify-between px-3.5 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <span
                          style={{ backgroundColor: peer.color }}
                          className="flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-semibold text-white"
                        >
                          {peer.initial}
                        </span>
                        <div>
                          <p className="text-xs font-semibold text-[var(--text-primary)]">
                            {peer.name}
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)]">{peer.meta}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="flex h-6 w-6 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]">
                          {peer.micOn ? (
                            <Mic className="h-3 w-3 text-emerald-500" />
                          ) : (
                            <MicOff className="h-3 w-3 text-[var(--text-muted)]" />
                          )}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${peer.badgeTone}`}
                        >
                          {peer.badge}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </BentoPlate>
          </div>

          {/* Right: Editorial heading + crisp vertical numbered flow */}
          <div className="order-1 space-y-6 lg:order-2 lg:col-span-5">
            <div>
              <h2 className="text-balance text-2xl font-semibold tracking-[-0.03em] text-[var(--text-primary)] sm:text-4xl sm:leading-[1.12]">
                Go live with one link.
                <span className="mt-1 block text-[var(--text-secondary)]">
                  No accounts to join.
                </span>
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
                Keep working solo on your device. Whenever you want teammates inside the board,
                click Go live and share a unique room link.
              </p>
            </div>

            <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
              {[
                {
                  num: "01",
                  title: "Generate a unique link",
                  desc: "Every session gets a fresh randomized room ID.",
                },
                {
                  num: "02",
                  title: "Switch Watch or Edit anytime",
                  desc: "Flip watch-only mode or lock the board with one click.",
                },
                {
                  num: "03",
                  title: "Guests join in seconds",
                  desc: "Open the link and draw or follow along right away.",
                },
              ].map((item) => (
                <div key={item.num} className="flex items-start gap-3.5 py-3.5">
                  <span className="mt-0.5 font-mono text-xs font-semibold tabular-nums text-[var(--accent)]">
                    {item.num}
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-[var(--text-primary)]">{item.title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {item.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <Link
              href="/board?id=sandbox"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)] hover:text-[var(--text-accent)]"
            >
              Try a live board
              <Radio className="h-3.5 w-3.5 text-[var(--accent)]" />
            </Link>
          </div>
        </div>
      </section>

      {/* Section 4: Talk right where you draw (Interactive Shape-Linked Chat + Icon-Only Voice Capsule) */}
      <section id="talk" className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="mx-auto max-w-6xl px-6 py-20">
          <div className="max-w-2xl">
            <h2 className="text-balance text-2xl font-semibold tracking-[-0.03em] text-[var(--text-primary)] sm:text-4xl sm:leading-[1.12]">
              Talk right where you draw.
              <span className="mt-1 block text-[var(--text-secondary)]">
                Pin shapes in chat or speak live.
              </span>
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
              Reference any element in room chat so teammates jump right to it, or toggle voice
              straight from the top bar without leaving the board.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
            {/* Chat + Shape link bento */}
            <div className="lg:col-span-7">
              <BentoPlate theme={theme} testId="bento-chat">
                <div className="grid flex-1 grid-cols-1 sm:grid-cols-[0.95fr_1.15fr]">
                  <div className="flex flex-col justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 sm:border-b-0 sm:border-r">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        Board targets
                      </span>
                      <span className="rounded-full bg-[var(--bg-active-tool)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-accent)]">
                        Click to jump
                      </span>
                    </div>
                    <div className="my-4 space-y-2">
                      {SHAPE_TARGETS.map((shape) => {
                        const active = focusedShape === shape.id;
                        return (
                          <button
                            key={shape.id}
                            type="button"
                            onClick={() => setFocusedShape(shape.id)}
                            className={`t-interactive flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left ${
                              active
                                ? "border-[#EB9B16] bg-[var(--bg-active-tool)] shadow-xs"
                                : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]"
                            }`}
                          >
                            <div>
                              <p className="text-xs font-semibold text-[var(--text-primary)]">
                                {shape.label}
                              </p>
                              <p className="text-[11px] text-[var(--text-muted)]">{shape.hint}</p>
                            </div>
                            <span
                              className={`h-2 w-2 rounded-full ${
                                active ? "bg-[#EB9B16] ring-2 ring-[#EB9B16]/25" : "bg-[var(--border-strong)]"
                              }`}
                            />
                          </button>
                        );
                      })}
                    </div>
                    <span className="text-[11px] text-[var(--text-muted)]">
                      Focused: <strong className="text-[var(--text-primary)]">{SHAPE_TARGETS.find((s) => s.id === focusedShape)?.label}</strong>
                    </span>
                  </div>

                  <div className="flex flex-col justify-between bg-[var(--bg-surface)] p-4">
                    <div>
                      <div className="mb-3 flex items-center justify-between border-b border-[var(--border-subtle)] pb-2 text-xs">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                          <MessageSquare className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                          Room chat
                        </span>
                        <span className="text-[11px] tabular-nums text-[var(--text-muted)]">
                          3 online
                        </span>
                      </div>

                      <div className="space-y-3 text-xs">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#D97706] text-[10px] font-semibold text-white">
                              M
                            </span>
                            <span className="font-semibold text-[var(--text-primary)]">Maya</span>
                            <span className="text-[10px] tabular-nums text-[var(--text-muted)]">
                              14:20
                            </span>
                          </div>
                          <div className="mt-1 space-y-1.5 pl-7">
                            <p className="text-[var(--text-secondary)]">
                              Check this section before we go live:
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {SHAPE_TARGETS.map((shape) => (
                                <button
                                  key={shape.id}
                                  type="button"
                                  data-testid={`demo-jump-${shape.id}`}
                                  onClick={() => setFocusedShape(shape.id)}
                                  className={`t-interactive inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium ${
                                    focusedShape === shape.id
                                      ? "bg-[var(--bg-active-tool)] text-[var(--text-accent)]"
                                      : "bg-[var(--bg-muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                                  }`}
                                >
                                  <Crosshair className="h-2.5 w-2.5" />
                                  {shape.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>

                        <div>
                          <div className="flex items-center gap-2">
                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#0D9488] text-[10px] font-semibold text-white">
                              L
                            </span>
                            <span className="font-semibold text-[var(--text-primary)]">Liam</span>
                            <span className="text-[10px] tabular-nums text-[var(--text-muted)]">
                              14:21
                            </span>
                          </div>
                          <p className="mt-1 pl-7 text-[var(--text-secondary)]">
                            Looks sharp — ready to share!
                          </p>
                        </div>

                        {chatReplies.map((reply) => (
                          <div key={reply.id}>
                            <div className="flex items-center gap-2">
                              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#2563EB] text-[10px] font-semibold text-white">
                                Y
                              </span>
                              <span className="font-semibold text-[var(--text-primary)]">You</span>
                            </div>
                            <p className="mt-0.5 pl-7 text-[var(--text-primary)]">{reply.text}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <form onSubmit={sendDemoChat} className="mt-4 flex items-center gap-1.5">
                      <input
                        type="text"
                        value={chatDraft}
                        onChange={(e) => setChatDraft(e.target.value)}
                        placeholder="Reply in demo chat..."
                        className="h-8 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                      />
                      <button
                        type="submit"
                        aria-label="Send demo message"
                        className="t-interactive flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)] text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)]"
                      >
                        <Send className="h-3.5 w-3.5" />
                      </button>
                    </form>
                  </div>
                </div>
              </BentoPlate>
            </div>

            {/* Icon-only Voice Capsule bento matching real LiveStudioCapsule */}
            <div className="lg:col-span-5">
              <BentoPlate theme={theme} testId="bento-voice">
                <div className="flex flex-1 flex-col justify-between bg-[var(--bg-surface)] p-5 sm:p-6">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                        Voice huddle in the top bar
                      </h3>
                      {voiceMode === "mic" && (
                        <span className="flex h-4 items-end gap-0.5" aria-hidden="true">
                          <span className="h-2 w-0.5 animate-pulse rounded-full bg-emerald-500" />
                          <span className="h-3.5 w-0.5 animate-pulse rounded-full bg-emerald-400 [animation-delay:120ms]" />
                          <span className="h-2.5 w-0.5 animate-pulse rounded-full bg-emerald-500 [animation-delay:240ms]" />
                        </span>
                      )}
                    </div>
                    <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                      Hop on audio straight from the studio capsule — speak live, mute, or stay
                      listen-only.
                    </p>
                  </div>

                  {/* Cropped Real Top-Right LiveStudioCapsule Voice Bar (icon-only buttons) */}
                  <div className="my-5 flex items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-app)] p-2">
                    <div className="flex items-center gap-2 pl-1">
                      <div className="flex -space-x-1.5">
                        <span
                          className={`flex h-7 w-7 items-center justify-center rounded-full border-2 border-[var(--bg-app)] bg-[#EB9B16] text-xs font-semibold text-black ${
                            voiceMode === "mic" ? "ring-2 ring-emerald-500" : ""
                          }`}
                        >
                          Y
                        </span>
                        <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-[var(--bg-app)] bg-[#0D9488] text-xs font-semibold text-white">
                          L
                        </span>
                      </div>
                      <span className="text-xs font-medium text-[var(--text-primary)]">
                        {voiceMode === "mic"
                          ? "Mic active"
                          : voiceMode === "muted"
                            ? "Muted"
                            : voiceMode === "listening"
                              ? "Listening"
                              : "Voice off"}
                      </span>
                    </div>

                    {voiceMode === "idle" ? (
                      <button
                        type="button"
                        data-testid="demo-voice-join"
                        title="Join voice"
                        aria-label="Join voice"
                        onClick={() => setVoiceMode("mic")}
                        className="t-interactive flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
                      >
                        <Mic className="h-3.5 w-3.5" />
                      </button>
                    ) : (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          title={
                            voiceMode === "mic"
                              ? "Mute mic"
                              : voiceMode === "muted"
                                ? "Switch to listen-only"
                                : "Unmute mic"
                          }
                          aria-label="Toggle voice mode"
                          onClick={() =>
                            setVoiceMode((m) =>
                              m === "mic" ? "muted" : m === "muted" ? "listening" : "mic",
                            )
                          }
                          className={`t-interactive flex h-8 w-8 items-center justify-center rounded-lg ${
                            voiceMode === "mic"
                              ? "bg-emerald-600 text-white"
                              : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
                          }`}
                        >
                          {voiceMode === "listening" ? (
                            <Headphones className="h-3.5 w-3.5" />
                          ) : voiceMode === "muted" ? (
                            <MicOff className="h-3.5 w-3.5" />
                          ) : (
                            <Mic className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          title="Leave voice"
                          aria-label="Leave voice"
                          onClick={() => setVoiceMode("idle")}
                          className="t-interactive flex h-8 w-8 items-center justify-center rounded-lg text-red-500 hover:bg-red-500/15"
                        >
                          <PhoneOff className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="space-y-3">
                    <div className="grid grid-cols-4 gap-1">
                      {(
                        [
                          ["mic", "Mic on"],
                          ["muted", "Muted"],
                          ["listening", "Listen"],
                          ["idle", "Off"],
                        ] as const
                      ).map(([mode, label]) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setVoiceMode(mode)}
                          className={`h-7 rounded-lg border text-[10px] font-medium transition ${
                            voiceMode === mode
                              ? "border-[var(--accent)] bg-[var(--bg-active-tool)] text-[var(--text-accent)]"
                              : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-[11px] text-[var(--text-muted)]">
                      <span className="inline-flex items-center gap-1.5">
                        <Radio className="h-3 w-3 text-emerald-500" />
                        Live studio bar preview
                      </span>
                      <Link
                        href="/board?id=sandbox"
                        className="font-semibold text-[var(--text-primary)] hover:text-[var(--text-accent)]"
                      >
                        Try in board →
                      </Link>
                    </div>
                  </div>
                </div>
              </BentoPlate>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
