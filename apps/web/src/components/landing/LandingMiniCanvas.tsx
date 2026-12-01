"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import {
  ArrowUpRight,
  Circle,
  Diamond,
  GitBranch,
  Layout,
  MousePointer2,
  Network,
  Pencil,
  RotateCcw,
  Square,
  StickyNote,
} from "lucide-react";
import type { ArrowElement, CanvasElement, FillStyle, TextElement } from "@unamed/shared";
import {
  bumpElementVersion,
  createElement,
  getElementAtPoint,
  moveElements,
  renderInteractiveOverlay,
  renderStaticScene,
  setupHiDPICanvas,
  updateBoundArrows,
} from "@/engine";
import { resolveThemeColor } from "@/engine/themeColors";

type MiniTool = "select" | "rectangle" | "diamond" | "ellipse" | "arrow" | "freedraw" | "sticky";
type ShowcasePreset = "flow" | "mindmap" | "wireframe";

const MINI_STROKE_SWATCHES = ["#09090B", "#EB9B16", "#059669", "#2563EB", "#E11D48"] as const;
const MINI_BG_SWATCHES = ["transparent", "#FEF3C7", "#ECFDF5", "#EFF6FF"] as const;

function buildLabeledBox(
  kind: "rectangle" | "ellipse" | "diamond",
  x: number,
  y: number,
  width: number,
  height: number,
  label: string,
  bg: string,
  stroke = "#09090B",
): [CanvasElement, TextElement] {
  const shape = createElement(kind, { x, y, width, height });
  shape.backgroundColor = bg;
  shape.strokeColor = stroke;
  const text = createElement("text", { x, y, width, height, text: label }) as TextElement;
  text.containerId = shape.id;
  text.fontSize = 13;
  text.textAlign = "center";
  text.verticalAlign = "middle";
  text.autoResize = false;
  shape.boundElements = [{ id: text.id, type: "text" }];
  return [shape, text];
}

function buildPresetScene(preset: ShowcasePreset): CanvasElement[] {
  if (preset === "mindmap") {
    const [root, rt] = buildLabeledBox("rectangle", 72, 170, 156, 56, "Arcdraw Studio", "#FEF3C7");
    const [c1, c1t] = buildLabeledBox("rectangle", 300, 74, 158, 48, "60fps Canvas2D", "#EFF6FF");
    const [c2, c2t] = buildLabeledBox("rectangle", 300, 174, 158, 48, "Edge Multiplayer", "#ECFDF5");
    const [c3, c3t] = buildLabeledBox("rectangle", 300, 274, 158, 48, "Arcdraw AI Engine", "#FEF3C7");

    const link = (from: CanvasElement, to: CanvasElement, color: string) => {
      const a = createElement("arrow", {
        x: from.x + from.width + 6,
        y: from.y + from.height / 2,
        width: to.x - (from.x + from.width) - 12,
        height: 10,
        points: [
          [0, 0],
          [to.x - from.x - from.width - 12, to.y + to.height / 2 - (from.y + from.height / 2)],
        ],
      }) as ArrowElement;
      a.startBinding = { elementId: from.id, focus: 0, gap: 6 };
      a.endBinding = { elementId: to.id, focus: 0, gap: 6 };
      a.strokeColor = color;
      return a;
    };

    const note = createElement("sticky", {
      x: 520,
      y: 132,
      width: 170,
      height: 120,
      text: "Press Tab for child,\nEnter for sibling node",
    });
    note.backgroundColor = "#FEF3C7";

    return [
      root,
      rt,
      c1,
      c1t,
      c2,
      c2t,
      c3,
      c3t,
      link(root, c1, "#2563EB"),
      link(root, c2, "#059669"),
      link(root, c3, "#EB9B16"),
      note,
    ];
  }

  if (preset === "wireframe") {
    const frame = createElement("rectangle", { x: 64, y: 54, width: 420, height: 296 });
    frame.backgroundColor = "#FFFFFF";
    frame.strokeColor = "#52525B";
    frame.roughness = 0;

    const [nav, navT] = buildLabeledBox(
      "rectangle",
      84,
      74,
      380,
      44,
      "Workspace Navbar  ·  Search  ·  Share",
      "#F4F4F5",
      "#52525B",
    );
    nav.roughness = 0;
    const [cardA, cardAT] = buildLabeledBox("rectangle", 84, 138, 178, 112, "Board Preview A", "#FEF3C7");
    const [cardB, cardBT] = buildLabeledBox("rectangle", 286, 138, 178, 112, "Board Preview B", "#EFF6FF");
    const [cta, ctaT] = buildLabeledBox("rectangle", 84, 272, 160, 44, "New Board +", "#EB9B16", "#09090B");

    const note = createElement("sticky", {
      x: 520,
      y: 118,
      width: 172,
      height: 118,
      text: "Select wireframe &\nconvert → Tailwind TSX",
    });
    note.backgroundColor = "#ECFDF5";

    return [frame, nav, navT, cardA, cardAT, cardB, cardBT, cta, ctaT, note];
  }

  // Default: "flow"
  const [r1, t1] = buildLabeledBox("rectangle", 66, 112, 174, 78, "Drafting Canvas", "#FEF3C7");
  const [r2, t2] = buildLabeledBox("ellipse", 328, 112, 174, 78, "Edge Sync Room", "#EFF6FF");

  const arrow = createElement("arrow", {
    x: 246,
    y: 151,
    width: 76,
    height: 0,
    points: [
      [0, 0],
      [76, 0],
    ],
  }) as ArrowElement;
  arrow.startBinding = { elementId: r1.id, focus: 0, gap: 6 };
  arrow.endBinding = { elementId: r2.id, focus: 0, gap: 6 };
  arrow.strokeColor = "#EB9B16";
  arrow.label = "WSS";

  const sticky = createElement("sticky", {
    x: 110,
    y: 244,
    width: 196,
    height: 108,
    text: "Drag any shape or pick\na swatch on the right ->",
  });
  sticky.backgroundColor = "#ECFDF5";

  return [r1, t1, r2, t2, arrow, sticky];
}

export function LandingMiniCanvas({ theme }: { theme: "light" | "dark" }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const staticRef = useRef<HTMLCanvasElement | null>(null);
  const overlayRef = useRef<HTMLCanvasElement | null>(null);
  const elementsRef = useRef<CanvasElement[]>(buildPresetScene("flow"));
  const selectedIdsRef = useRef<string[]>([]);
  const toolRef = useRef<MiniTool>("select");
  const styleDefaultsRef = useRef<{
    strokeColor: string;
    backgroundColor: string;
    fillStyle: FillStyle;
    roughness: number;
  }>({
    strokeColor: "#09090B",
    backgroundColor: "#FEF3C7",
    fillStyle: "solid",
    roughness: 1,
  });

  const dragRef = useRef<{
    kind: "none" | "move" | "draw" | "linear" | "freedraw";
    id?: string;
    sx: number;
    sy: number;
    snapshot?: CanvasElement[];
  }>({ kind: "none", sx: 0, sy: 0 });
  const scheduleRef = useRef<() => void>(() => {});

  const [preset, setPreset] = useState<ShowcasePreset>("flow");
  const [hasInteracted, setHasInteracted] = useState(false);
  const [tool, setTool] = useState<MiniTool>("select");
  const [count, setCount] = useState(elementsRef.current.length);
  const [activeStroke, setActiveStroke] = useState("#09090B");
  const [activeBg, setActiveBg] = useState("transparent");
  const [activeFill, setActiveFill] = useState<FillStyle>("solid");
  const [activeRough, setActiveRough] = useState<number>(1);

  useEffect(() => {
    toolRef.current = tool;
  }, [tool]);

  const applyStyle = (
    patch: Partial<{
      strokeColor: string;
      backgroundColor: string;
      fillStyle: FillStyle;
      roughness: number;
    }>,
  ) => {
    setHasInteracted(true);
    styleDefaultsRef.current = { ...styleDefaultsRef.current, ...patch };
    if (patch.strokeColor !== undefined) setActiveStroke(patch.strokeColor);
    if (patch.backgroundColor !== undefined) setActiveBg(patch.backgroundColor);
    if (patch.fillStyle !== undefined) setActiveFill(patch.fillStyle);
    if (patch.roughness !== undefined) setActiveRough(patch.roughness);

    if (selectedIdsRef.current.length > 0) {
      const sel = new Set(selectedIdsRef.current);
      elementsRef.current = elementsRef.current.map((el) =>
        sel.has(el.id) ? bumpElementVersion({ ...el, ...patch } as CanvasElement) : el,
      );
      scheduleRef.current();
    }
  };

  const loadPreset = (nextPreset: ShowcasePreset) => {
    setPreset(nextPreset);
    elementsRef.current = buildPresetScene(nextPreset);
    selectedIdsRef.current = [];
    setCount(elementsRef.current.length);
    scheduleRef.current();
  };

  useEffect(() => {
    const container = containerRef.current;
    const sCanvas = staticRef.current;
    const oCanvas = overlayRef.current;
    if (!container || !sCanvas || !oCanvas) return;

    let rafId = 0;
    const render = () => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      const { dpr } = setupHiDPICanvas(sCanvas, w, h);
      setupHiDPICanvas(oCanvas, w, h);
      const sCtx = sCanvas.getContext("2d");
      const oCtx = oCanvas.getContext("2d");
      if (!sCtx || !oCtx) return;

      renderStaticScene(sCtx, elementsRef.current, {
        viewport: { scrollX: 0, scrollY: 0, zoom: 1 },
        cssWidth: w,
        cssHeight: h,
        dpr,
        theme,
        gridEnabled: true,
        gridSize: 20,
      });

      renderInteractiveOverlay(oCtx, elementsRef.current, {
        viewport: { scrollX: 0, scrollY: 0, zoom: 1 },
        cssWidth: w,
        cssHeight: h,
        dpr,
        theme,
        selectedIds: selectedIdsRef.current,
      });
    };

    const schedule = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(render);
    };
    scheduleRef.current = schedule;

    schedule();
    window.addEventListener("resize", schedule);

    const getPos = (e: PointerEvent): [number, number] => {
      const rect = oCanvas.getBoundingClientRect();
      return [e.clientX - rect.left, e.clientY - rect.top];
    };

    const onDown = (e: PointerEvent) => {
      setHasInteracted(true);
      oCanvas.setPointerCapture(e.pointerId);
      const [x, y] = getPos(e);
      const t = toolRef.current;

      if (t === "select") {
        const hit =
          getElementAtPoint(elementsRef.current, x, y, 1, false) ??
          getElementAtPoint(elementsRef.current, x, y, 1, true);
        selectedIdsRef.current = hit ? [hit.id] : [];
        if (hit) {
          setActiveStroke(hit.strokeColor);
          setActiveBg(hit.backgroundColor);
          setActiveFill(hit.fillStyle);
          setActiveRough(hit.roughness);
          dragRef.current = {
            kind: "move",
            sx: x,
            sy: y,
            snapshot: structuredClone(elementsRef.current),
          };
        }
        schedule();
        return;
      }

      if (t === "freedraw") {
        const el = createElement("freedraw", {
          x,
          y,
          points: [[0, 0]],
        });
        el.strokeColor = styleDefaultsRef.current.strokeColor;
        elementsRef.current = [...elementsRef.current, el];
        dragRef.current = { kind: "freedraw", id: el.id, sx: x, sy: y };
        setCount(elementsRef.current.length);
        schedule();
        return;
      }

      if (t === "arrow") {
        const arr = createElement("arrow", {
          x,
          y,
          points: [
            [0, 0],
            [0, 0],
          ],
        }) as ArrowElement;
        arr.strokeColor = styleDefaultsRef.current.strokeColor;
        elementsRef.current = [...elementsRef.current, arr];
        selectedIdsRef.current = [arr.id];
        dragRef.current = { kind: "linear", id: arr.id, sx: x, sy: y };
        setCount(elementsRef.current.length);
        schedule();
        return;
      }

      const el = createElement(t, { x, y, width: 4, height: 4 });
      el.strokeColor = styleDefaultsRef.current.strokeColor;
      el.backgroundColor = styleDefaultsRef.current.backgroundColor;
      el.fillStyle = styleDefaultsRef.current.fillStyle;
      el.roughness = styleDefaultsRef.current.roughness;
      elementsRef.current = [...elementsRef.current, el];
      selectedIdsRef.current = [el.id];
      dragRef.current = { kind: "draw", id: el.id, sx: x, sy: y };
      setCount(elementsRef.current.length);
      schedule();
    };

    const onMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (drag.kind === "none") return;
      const [x, y] = getPos(e);

      if (drag.kind === "move" && drag.snapshot) {
        const sel = new Set(selectedIdsRef.current);
        for (const item of drag.snapshot) {
          if (item.type === "text" && item.containerId && sel.has(item.containerId)) {
            sel.add(item.id);
          }
        }
        let next = moveElements(drag.snapshot, sel, x - drag.sx, y - drag.sy);
        next = updateBoundArrows(next, sel);
        elementsRef.current = next;
        schedule();
        return;
      }

      if (drag.kind === "freedraw" && drag.id) {
        elementsRef.current = elementsRef.current.map((el) =>
          el.id === drag.id && el.type === "freedraw"
            ? { ...el, points: [...el.points, [x - drag.sx, y - drag.sy]] }
            : el,
        );
        schedule();
        return;
      }

      if (drag.kind === "linear" && drag.id) {
        elementsRef.current = elementsRef.current.map((el) =>
          el.id === drag.id && el.type === "arrow"
            ? bumpElementVersion({
                ...el,
                width: Math.abs(x - drag.sx),
                height: Math.abs(y - drag.sy),
                points: [
                  [0, 0],
                  [x - drag.sx, y - drag.sy],
                ],
              })
            : el,
        );
        schedule();
        return;
      }

      if (drag.kind === "draw" && drag.id) {
        const nx = Math.min(drag.sx, x);
        const ny = Math.min(drag.sy, y);
        const nw = Math.max(12, Math.abs(x - drag.sx));
        const nh = Math.max(12, Math.abs(y - drag.sy));
        elementsRef.current = elementsRef.current.map((el) =>
          el.id === drag.id ? bumpElementVersion({ ...el, x: nx, y: ny, width: nw, height: nh }) : el,
        );
        schedule();
      }
    };

    const onUp = (e: PointerEvent) => {
      if (oCanvas.hasPointerCapture(e.pointerId)) oCanvas.releasePointerCapture(e.pointerId);
      if (dragRef.current.kind === "draw" && dragRef.current.id) {
        const created = elementsRef.current.find((el) => el.id === dragRef.current.id);
        if (created && created.width < 16 && created.height < 16) {
          elementsRef.current = elementsRef.current.map((el) =>
            el.id === created.id
              ? bumpElementVersion({ ...el, width: 120, height: 76 })
              : el,
          );
          schedule();
        }
      }
      dragRef.current = { kind: "none", sx: 0, sy: 0 };
    };

    oCanvas.addEventListener("pointerdown", onDown);
    oCanvas.addEventListener("pointermove", onMove);
    oCanvas.addEventListener("pointerup", onUp);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", schedule);
      oCanvas.removeEventListener("pointerdown", onDown);
      oCanvas.removeEventListener("pointermove", onMove);
      oCanvas.removeEventListener("pointerup", onUp);
    };
  }, [theme]);

  return (
    /* Clean theme-native architectural drafting stage (100% pure #000000 / #FFFFFF alignment) */
    <div
      id="studio-showcase"
      style={{
        backgroundImage:
          theme === "dark"
            ? "radial-gradient(rgba(255,255,255,0.14) 1px, transparent 1px)"
            : "radial-gradient(rgba(9,9,11,0.13) 1px, transparent 1px)",
        backgroundSize: "18px 18px",
      }}
      className="relative overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 pb-4 pt-0 shadow-[var(--shadow-popover)] sm:px-6 sm:pb-6"
    >
      {/* Centered notched mode bay */}
      <div className="relative z-10 mb-3 flex justify-center sm:mb-4">
        <div
          data-testid="hero-preset-tabs"
          className="inline-flex items-center gap-1 rounded-b-2xl border border-t-0 border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1.5 shadow-[var(--shadow-island)]"
        >
          {(
            [
              { id: "flow", label: "System Flow", icon: GitBranch },
              { id: "mindmap", label: "Mindmap", icon: Network },
              { id: "wireframe", label: "Wireframe", icon: Layout },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = preset === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`hero-preset-${item.id}`}
                onClick={() => loadPreset(item.id)}
                className={`t-interactive inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium ${
                  active
                    ? "bg-[var(--bg-active-tool)] text-[var(--text-accent)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="relative z-10 overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] shadow-[var(--shadow-island)]">
        {/* Live interactive canvas */}
        <div ref={containerRef} className="relative h-[400px] w-full sm:h-[440px]">
          <canvas ref={staticRef} className="absolute inset-0 block" />
          <canvas ref={overlayRef} className="absolute inset-0 block cursor-crosshair touch-none" />

          {/* Ambient animated collaborator cursors (disappear on first user canvas click) */}
          {!hasInteracted && (
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              <motion.div
                animate={{ x: [390, 445, 415, 390], y: [230, 198, 252, 230] }}
                transition={{ duration: 7.5, repeat: Infinity, ease: "easeInOut" }}
                className="absolute hidden items-start gap-1 sm:flex"
              >
                <MousePointer2 className="h-4 w-4 fill-[#D97706] text-[#D97706]" />
                <span className="rounded-md bg-[#D97706] px-2 py-0.5 text-[10px] font-semibold text-white shadow-xs">
                  Maya
                </span>
              </motion.div>

              <motion.div
                animate={{ x: [560, 515, 578, 560], y: [96, 134, 118, 96] }}
                transition={{ duration: 8.5, repeat: Infinity, ease: "easeInOut" }}
                className="absolute hidden items-start gap-1 lg:flex"
              >
                <MousePointer2 className="h-4 w-4 fill-[#0D9488] text-[#0D9488]" />
                <span className="rounded-md bg-[#0D9488] px-2 py-0.5 text-[10px] font-semibold text-white shadow-xs">
                  Liam
                </span>
              </motion.div>
            </div>
          )}

          {/* Top-left workspace pill */}
          <div className="pointer-events-auto absolute left-3 top-3 z-10 flex h-9 items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/92 px-3 text-xs shadow-[var(--shadow-island)] backdrop-blur-md">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span className="font-semibold text-[var(--text-primary)]">Live Interactive Canvas</span>
            <span className="rounded-md bg-[var(--bg-muted)] px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-[var(--text-muted)]">
              {count} objects
            </span>
            <button
              type="button"
              onClick={() => loadPreset(preset)}
              title="Reset preview scene"
              className="flex h-6 w-6 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          </div>

          {/* Right floating StylePanel with theme-adapted swatches */}
          <aside className="pointer-events-auto absolute right-3 top-3 z-10 hidden w-48 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/95 p-3.5 text-xs shadow-[var(--shadow-island)] backdrop-blur-md md:block">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Stroke
            </p>
            <div className="mt-1.5 flex items-center gap-1.5">
              {MINI_STROKE_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`Hero stroke ${hex}`}
                  onClick={() => applyStyle({ strokeColor: hex })}
                  style={{ backgroundColor: resolveThemeColor(hex, theme) }}
                  className={`h-5 w-5 rounded-md border transition hover:scale-110 ${
                    activeStroke === hex
                      ? "border-transparent ring-2 ring-[var(--accent)] ring-offset-1 ring-offset-[var(--bg-elevated)]"
                      : "border-[var(--border-strong)]"
                  }`}
                />
              ))}
            </div>

            <p className="mt-3 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Fill
            </p>
            <div className="mt-1.5 flex items-center gap-1.5">
              {MINI_BG_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`Hero fill ${hex}`}
                  onClick={() => applyStyle({ backgroundColor: hex })}
                  style={
                    hex === "transparent"
                      ? {
                          backgroundImage:
                            theme === "dark"
                              ? "linear-gradient(45deg, rgba(255,255,255,0.14) 25%, transparent 25%, transparent 75%, rgba(255,255,255,0.14) 75%), linear-gradient(45deg, rgba(255,255,255,0.14) 25%, transparent 25%, transparent 75%, rgba(255,255,255,0.14) 75%)"
                              : "linear-gradient(45deg, #d4d4d8 25%, transparent 25%, transparent 75%, #d4d4d8 75%), linear-gradient(45deg, #d4d4d8 25%, transparent 25%, transparent 75%, #d4d4d8 75%)",
                          backgroundSize: "8px 8px",
                          backgroundPosition: "0 0, 4px 4px",
                        }
                      : { backgroundColor: resolveThemeColor(hex, theme) }
                  }
                  className={`h-5 w-5 rounded-md border transition hover:scale-110 ${
                    activeBg === hex
                      ? "border-transparent ring-2 ring-[var(--accent)] ring-offset-1 ring-offset-[var(--bg-elevated)]"
                      : "border-[var(--border-strong)]"
                  }`}
                />
              ))}
            </div>

            <div className="mt-3 grid grid-cols-2 gap-1">
              {(["solid", "hachure"] as FillStyle[]).map((fs) => (
                <button
                  key={fs}
                  type="button"
                  onClick={() => applyStyle({ fillStyle: fs })}
                  className={`h-7 rounded-lg border text-[10px] font-medium capitalize ${
                    activeFill === fs
                      ? "border-[var(--accent)] bg-[var(--bg-active-tool)] text-[var(--text-accent)]"
                      : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
                  }`}
                >
                  {fs === "hachure" ? "Hatch" : "Solid"}
                </button>
              ))}
            </div>

            <div className="mt-1.5 grid grid-cols-2 gap-1">
              {[
                { label: "Clean", val: 0 },
                { label: "Sketch", val: 1 },
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => applyStyle({ roughness: item.val })}
                  className={`h-7 rounded-lg border text-[10px] font-medium ${
                    activeRough === item.val
                      ? "border-[var(--accent)] bg-[var(--bg-active-tool)] text-[var(--text-accent)]"
                      : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </aside>

          {/* Bottom-center floating studio dock */}
          <div className="pointer-events-auto absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 items-center gap-0.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 p-1 shadow-[var(--shadow-island)] backdrop-blur-md">
            {(
              [
                ["select", MousePointer2, "Select"],
                ["rectangle", Square, "Rect"],
                ["diamond", Diamond, "Diamond"],
                ["ellipse", Circle, "Ellipse"],
                ["arrow", ArrowUpRight, "Arrow"],
                ["freedraw", Pencil, "Draw"],
                ["sticky", StickyNote, "Sticky"],
              ] as const
            ).map(([id, Icon, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTool(id)}
                title={label}
                className={`t-interactive flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium ${
                  tool === id
                    ? "bg-[var(--bg-active-tool)] text-[var(--text-accent)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{label}</span>
              </button>
            ))}

            <span className="mx-1 h-4 w-px bg-[var(--border-subtle)]" />

            <Link
              href="/board?id=sandbox"
              className="t-interactive inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--accent)] px-3 text-xs font-semibold text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)]"
            >
              Full Editor
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
