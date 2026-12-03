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
import {
  AVATAR_CATALOG,
  type ArrowElement,
  type CanvasElement,
  type CollaboratorPresence,
  type CursorPayload,
  type TextElement,
} from "@unamed/shared";
import { AnimatedStudioCursor, type CursorWaypoint } from "@/components/landing/AnimatedStudioCursor";
import { StudioWindowPlate } from "@/components/landing/StudioWindowPlate";
import { UserAvatar } from "@/components/ui/UserAvatar";
import {
  createElement,
  renderInteractiveOverlay,
  renderStaticScene,
  setupHiDPICanvas,
} from "@/engine";
import { PROFILE_UPDATED_EVENT, getLocalProfile, type LocalUserProfile } from "@/lib/localProfile";

const SHAPE_TARGETS = [
  { id: "hero", label: "Hero Header", hint: "Updated spacing", cursor: { xPct: 72, yPct: 31 } },
  { id: "flow", label: "Product Flow", hint: "2 steps left", cursor: { xPct: 74, yPct: 54 } },
  { id: "notes", label: "Launch Checklist", hint: "Ready for review", cursor: { xPct: 70, yPct: 77 } },
] as const;

const LIVE_MAYA_WAYPOINTS: readonly CursorWaypoint[] = [
  { xPct: 16, yPct: 34, pressed: true },
  { xPct: 34, yPct: 24, pressed: false },
  { xPct: 24, yPct: 58, pressed: true },
];

const LIVE_LIAM_WAYPOINTS: readonly CursorWaypoint[] = [
  { xPct: 68, yPct: 48, pressed: false },
  { xPct: 54, yPct: 28, pressed: true },
  { xPct: 74, yPct: 62, pressed: false },
];

function InstantSketchPreview({
  theme,
  roughness,
}: {
  theme: "light" | "dark";
  roughness: 0 | 1;
}) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const staticRef = useRef<HTMLCanvasElement | null>(null);
  const overlayRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const sCanvas = staticRef.current;
    const oCanvas = overlayRef.current;
    if (!wrap || !sCanvas || !oCanvas) return;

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

    const sceneEls: CanvasElement[] = [
      s1,
      t1,
      s2,
      t2,
      s3,
      t3,
      link(s1, s2, "#09090B"),
      link(s2, s3, "#EB9B16"),
      note,
    ];

    const actors: CollaboratorPresence[] = [
      {
        clientId: "instant-maya",
        userId: "instant-maya",
        name: "Maya",
        username: "maya",
        avatarUrl: AVATAR_CATALOG[1]!.url,
        color: "#D97706",
        role: "editor",
        inVoice: false,
        isMuted: true,
        isSpeaking: false,
        listenOnly: false,
        selectedElementIds: [s2.id],
        followingClientId: null,
      },
      {
        clientId: "instant-liam",
        userId: "instant-liam",
        name: "Liam",
        username: "liam",
        avatarUrl: AVATAR_CATALOG[0]!.url,
        color: "#0D9488",
        role: "editor",
        inVoice: false,
        isMuted: true,
        isSpeaking: false,
        listenOnly: false,
        selectedElementIds: [note.id],
        followingClientId: null,
      },
    ];

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let rafId = 0;
    const render = (now: number) => {
      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      const { dpr } = setupHiDPICanvas(sCanvas, w, h);
      setupHiDPICanvas(oCanvas, w, h);
      const sCtx = sCanvas.getContext("2d");
      const oCtx = oCanvas.getContext("2d");
      if (!sCtx || !oCtx) return;

      const zoom = Math.min(1, Math.max(0.55, (w - 32) / 550));
      const scrollX = w / (2 * zoom) - 275;
      const scrollY = h / (2 * zoom) - 134;
      const vp = { scrollX, scrollY, zoom };

      renderStaticScene(sCtx, sceneEls, {
        viewport: vp,
        cssWidth: w,
        cssHeight: h,
        dpr,
        theme,
        gridEnabled: true,
        gridSize: 20,
      });

      const phase = (now * 0.0012) % (Math.PI * 2);
      const mayaX = 272 + Math.cos(phase) * 76;
      const mayaY = 72 + Math.sin(phase * 1.4) * 26;
      const liamX = 280 + Math.sin(phase * 0.9) * 68;
      const liamY = 186 + Math.cos(phase * 1.2) * 18;

      const cursors: Record<string, CursorPayload> = {
        "instant-maya": { x: mayaX, y: mayaY, pointerDown: false },
        "instant-liam": { x: liamX, y: liamY, pointerDown: false },
      };

      const activeFocus = Math.floor((now / 2600) % 3);
      actors[0]!.selectedElementIds = [activeFocus === 0 ? s1.id : activeFocus === 1 ? s2.id : s3.id];

      renderInteractiveOverlay(oCtx, sceneEls, {
        viewport: vp,
        cssWidth: w,
        cssHeight: h,
        dpr,
        theme,
        selectedIds: [],
        collaborators: actors,
        cursors,
      });

      if (!reducedMotion) {
        rafId = requestAnimationFrame(render);
      }
    };

    rafId = requestAnimationFrame(render);
    if (typeof document !== "undefined" && "fonts" in document) {
      void document.fonts.load('500 13px "Virgil"').then(() => render(performance.now())).catch(() => {});
    }
    const onResize = () => render(performance.now());
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
    };
  }, [theme, roughness]);

  return (
    <div ref={wrapRef} className="relative h-[255px] w-full bg-[var(--bg-canvas)]">
      <canvas ref={staticRef} className="absolute inset-0 block" />
      <canvas ref={overlayRef} className="pointer-events-none absolute inset-0 block" />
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
  const [localProfile, setLocalProfile] = useState<LocalUserProfile | null>(null);

  useEffect(() => {
    setLocalProfile(getLocalProfile());
    const sync = () => setLocalProfile(getLocalProfile());
    window.addEventListener(PROFILE_UPDATED_EVENT, sync);
    return () => window.removeEventListener(PROFILE_UPDATED_EVENT, sync);
  }, []);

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

  const targetShape = SHAPE_TARGETS.find((s) => s.id === focusedShape) ?? SHAPE_TARGETS[1]!;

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
            <StudioWindowPlate
              theme={theme}
              testId="bento-instant-local"
              title="User Journey"
              headerRight={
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
              }
            >
              <InstantSketchPreview theme={theme} roughness={previewRoughness} />
            </StudioWindowPlate>
          </div>
        </div>
      </section>

      {/* Section 3: Go live with one link */}
      <section id="live" className="border-b border-[var(--border-subtle)] bg-[var(--bg-app)]">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-6 py-20 lg:grid-cols-12 lg:gap-12">
          {/* Left: Unified Live Room Console with macOS chrome + Live Cursor Stage */}
          <div className="order-2 lg:order-1 lg:col-span-7">
            <StudioWindowPlate
              theme={theme}
              testId="bento-go-live"
              title={
                <span className="inline-flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                    LIVE
                  </span>
                  <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                    {demoRoomId}
                  </span>
                </span>
              }
              headerRight={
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
              }
            >
              <div className="space-y-3.5 bg-[var(--bg-surface)] p-4 sm:p-5">
                {/* Live Mini Cursor Canvas Strip */}
                <div
                  style={{
                    backgroundImage:
                      theme === "dark"
                        ? "radial-gradient(rgba(255,255,255,0.12) 1px, transparent 1px)"
                        : "radial-gradient(rgba(9,9,11,0.11) 1px, transparent 1px)",
                    backgroundSize: "16px 16px",
                  }}
                  className="relative flex h-28 items-center justify-around overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4"
                >
                  <div className="rounded-lg border border-amber-500/50 bg-[#FEF3C7] px-3 py-1.5 text-[11px] font-semibold text-[#92400E] shadow-xs">
                    Wireframe A
                  </div>
                  <div className="h-px w-8 bg-[var(--border-strong)]" />
                  <div className="rounded-lg border border-teal-600/40 bg-[#CCFBF1] px-3 py-1.5 text-[11px] font-semibold text-[#115E59] shadow-xs">
                    API Gateway
                  </div>
                  <AnimatedStudioCursor
                    name="Maya · @maya"
                    color="#D97706"
                    waypoints={LIVE_MAYA_WAYPOINTS}
                    paused={false}
                  />
                  <AnimatedStudioCursor
                    name={boardLocked || watchOnlyDemo ? "Liam · Watching" : "Liam · @liam"}
                    color="#0D9488"
                    waypoints={LIVE_LIAM_WAYPOINTS}
                    intervalMs={2300}
                    paused={boardLocked || watchOnlyDemo}
                  />
                </div>

                {/* Unique Meet-style link share bar */}
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] p-1.5">
                    <div className="flex-1 truncate px-2.5 font-mono text-xs text-[var(--text-secondary)]">
                      {watchOnlyDemo
                        ? `app.arcdraw.workers.dev/board?id=${demoRoomId}&mode=view`
                        : `app.arcdraw.workers.dev/board?id=${demoRoomId}`}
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

                {/* Live Guest Permissions & Room Presence Feed with 3D Avatars */}
                <div
                  data-testid="bento-live-cursors"
                  className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)]"
                >
                  {[
                    {
                      name: "Maya",
                      username: "maya",
                      avatarUrl: AVATAR_CATALOG[1]!.url,
                      color: "#D97706",
                      meta: "Host · Always can edit",
                      badge: "Host",
                      badgeTone: "bg-[var(--bg-active-tool)] text-[var(--text-accent)]",
                      micOn: true,
                    },
                    {
                      name: "Liam",
                      username: "liam",
                      avatarUrl: AVATAR_CATALOG[0]!.url,
                      color: "#0D9488",
                      meta: boardLocked ? "Blocked by host lock" : "Drawing on canvas",
                      badge: boardLocked ? "Watch only" : "Can draw",
                      badgeTone: boardLocked
                        ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                        : "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
                      micOn: true,
                    },
                    {
                      name: "Noah",
                      username: "noah",
                      avatarUrl: AVATAR_CATALOG[5]!.url,
                      color: "#4F46E5",
                      meta: watchOnlyDemo || boardLocked ? "Viewing live updates" : "Joined via link",
                      badge: watchOnlyDemo || boardLocked ? "Watch only" : "Can draw",
                      badgeTone:
                        watchOnlyDemo || boardLocked
                          ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                          : "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
                      micOn: false,
                    },
                  ].map((peer) => (
                    <div key={peer.name} className="flex items-center justify-between px-3.5 py-2">
                      <div className="flex items-center gap-2.5">
                        <UserAvatar
                          name={peer.name}
                          color={peer.color}
                          avatarUrl={peer.avatarUrl}
                          size="sm"
                        />
                        <div>
                          <div className="flex items-center gap-1.5">
                            <p className="text-xs font-semibold text-[var(--text-primary)]">
                              {peer.name}
                            </p>
                            <span className="font-mono text-[10px] text-[var(--text-muted)]">
                              @{peer.username}
                            </span>
                          </div>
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
            </StudioWindowPlate>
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

      {/* Section 4: Talk right where you draw */}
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
            {/* Chat + Shape link bento with unified StudioWindowPlate + tracking cursor */}
            <div className="lg:col-span-7">
              <StudioWindowPlate
                theme={theme}
                testId="bento-chat"
                title="Pinned Chat & Targets"
                headerRight={
                  <span className="text-[11px] tabular-nums text-[var(--text-muted)]">
                    3 online
                  </span>
                }
              >
                <div className="grid flex-1 grid-cols-1 sm:grid-cols-[0.95fr_1.15fr]">
                  <div
                    style={{
                      backgroundImage:
                        theme === "dark"
                          ? "radial-gradient(rgba(255,255,255,0.1) 1px, transparent 1px)"
                          : "radial-gradient(rgba(9,9,11,0.09) 1px, transparent 1px)",
                      backgroundSize: "16px 16px",
                    }}
                    className="relative flex flex-col justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 sm:border-b-0 sm:border-r"
                  >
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
                      Focused: <strong className="text-[var(--text-primary)]">{targetShape.label}</strong>
                    </span>

                    <AnimatedStudioCursor
                      name="Maya"
                      color="#D97706"
                      waypoints={[{ xPct: targetShape.cursor.xPct, yPct: targetShape.cursor.yPct, pressed: true }]}
                      paused
                    />
                  </div>

                  <div className="flex flex-col justify-between bg-[var(--bg-surface)] p-4">
                    <div>
                      <div className="mb-3 flex items-center justify-between border-b border-[var(--border-subtle)] pb-2 text-xs">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                          <MessageSquare className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                          Room chat
                        </span>
                        <span className="text-[10px] font-medium text-[var(--text-accent)]">
                          @handles active
                        </span>
                      </div>

                      <div className="space-y-3 text-xs">
                        <div>
                          <div className="flex items-center gap-2">
                            <UserAvatar
                              name="Maya"
                              color="#D97706"
                              avatarUrl={AVATAR_CATALOG[1]!.url}
                              size="xs"
                            />
                            <span className="font-semibold text-[var(--text-primary)]">Maya</span>
                            <span className="font-mono text-[10px] text-[var(--text-muted)]">
                              @maya
                            </span>
                            <span className="ml-auto text-[10px] tabular-nums text-[var(--text-muted)]">
                              14:20
                            </span>
                          </div>
                          <div className="mt-1 space-y-1.5 pl-8">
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
                            <UserAvatar
                              name="Liam"
                              color="#0D9488"
                              avatarUrl={AVATAR_CATALOG[0]!.url}
                              size="xs"
                            />
                            <span className="font-semibold text-[var(--text-primary)]">Liam</span>
                            <span className="font-mono text-[10px] text-[var(--text-muted)]">
                              @liam
                            </span>
                            <span className="ml-auto text-[10px] tabular-nums text-[var(--text-muted)]">
                              14:21
                            </span>
                          </div>
                          <p className="mt-1 pl-8 text-[var(--text-secondary)]">
                            Looks sharp — ready to share!
                          </p>
                        </div>

                        {chatReplies.map((reply) => (
                          <div key={reply.id}>
                            <div className="flex items-center gap-2">
                              <UserAvatar
                                name={localProfile?.name || "You"}
                                color={localProfile?.avatarColor || "#EB9B16"}
                                avatarUrl={localProfile?.avatarUrl}
                                size="xs"
                              />
                              <span className="font-semibold text-[var(--text-primary)]">
                                {localProfile?.name || "You"}
                              </span>
                              {localProfile?.username && (
                                <span className="font-mono text-[10px] text-[var(--text-muted)]">
                                  @{localProfile.username}
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 pl-8 text-[var(--text-primary)]">{reply.text}</p>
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
              </StudioWindowPlate>
            </div>

            {/* Icon-only Voice Capsule bento with matching macOS chrome */}
            <div className="lg:col-span-5">
              <StudioWindowPlate
                theme={theme}
                testId="bento-voice"
                title="Voice Capsule"
                headerRight={
                  voiceMode === "mic" ? (
                    <span className="flex h-4 items-end gap-0.5" aria-hidden="true">
                      <span className="h-2 w-0.5 animate-pulse rounded-full bg-emerald-500" />
                      <span className="h-3.5 w-0.5 animate-pulse rounded-full bg-emerald-400 [animation-delay:120ms]" />
                      <span className="h-2.5 w-0.5 animate-pulse rounded-full bg-emerald-500 [animation-delay:240ms]" />
                    </span>
                  ) : null
                }
              >
                <div className="flex flex-1 flex-col justify-between bg-[var(--bg-surface)] p-5 sm:p-6">
                  <div className="space-y-1.5">
                    <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                      Voice huddle in the top bar
                    </h3>
                    <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                      Hop on audio straight from the studio capsule — speak live, mute, or stay
                      listen-only.
                    </p>
                  </div>

                  {/* Cropped Real Top-Right LiveStudioCapsule Voice Bar with 3D avatars */}
                  <div className="my-5 flex items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-app)] p-2">
                    <div className="flex items-center gap-2 pl-1">
                      <div className="flex -space-x-1.5">
                        <UserAvatar
                          name={localProfile?.name || "You"}
                          color={localProfile?.avatarColor || "#EB9B16"}
                          avatarUrl={localProfile?.avatarUrl ?? AVATAR_CATALOG[2]!.url}
                          size="sm"
                          className={`border-2 border-[var(--bg-app)] ${
                            voiceMode === "mic" ? "ring-2 ring-emerald-500" : ""
                          }`}
                        />
                        <UserAvatar
                          name="Liam"
                          color="#0D9488"
                          avatarUrl={AVATAR_CATALOG[0]!.url}
                          size="sm"
                          className="border-2 border-[var(--bg-app)]"
                        />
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
              </StudioWindowPlate>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
