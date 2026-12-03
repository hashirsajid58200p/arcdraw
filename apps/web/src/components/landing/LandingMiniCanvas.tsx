"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Circle,
  Diamond,
  HelpCircle,
  Layers,
  Map as MapIcon,
  MousePointer2,
  Pencil,
  Radio,
  RotateCcw,
  Square,
  StickyNote,
} from "lucide-react";
import type {
  ArrowElement,
  CanvasElement,
  CollaboratorPresence,
  CursorPayload,
  FillStyle,
  TextElement,
  ViewportState,
} from "@unamed/shared";
import {
  bumpElementVersion,
  createElement,
  getElementAtPoint,
  moveElements,
  renderInteractiveOverlay,
  renderStaticScene,
  screenToScene,
  setupHiDPICanvas,
  updateBoundArrows,
} from "@/engine";
import { resolveThemeColor } from "@/engine/themeColors";

type MiniTool = "select" | "rectangle" | "diamond" | "ellipse" | "arrow" | "freedraw" | "sticky";
type ShowcasePreset = "flow" | "mindmap" | "arch" | "sprint" | "wireframe";

const PRESET_ORDER: ShowcasePreset[] = ["flow", "mindmap", "arch", "sprint", "wireframe"];

const PRESET_TITLES: Record<ShowcasePreset, string> = {
  flow: "Product Launch Flow",
  mindmap: "Growth Brainstorm",
  arch: "Realtime Sync Architecture",
  sprint: "Q4 Sprint Board",
  wireframe: "Workspace App Mockup",
};

const MINI_STROKE_SWATCHES = ["#09090B", "#EB9B16", "#059669", "#2563EB", "#E11D48"] as const;
const MINI_BG_SWATCHES = ["transparent", "#FEF3C7", "#ECFDF5", "#EFF6FF"] as const;

const COLOR_PAIRS: ReadonlyArray<{ stroke: string; bg: string }> = [
  { stroke: "#09090B", bg: "#FEF3C7" },
  { stroke: "#2563EB", bg: "#EFF6FF" },
  { stroke: "#059669", bg: "#ECFDF5" },
  { stroke: "#EB9B16", bg: "#FEF3C7" },
  { stroke: "#E11D48", bg: "#FFE4E6" },
];

function pickRandomColorPair(prevStroke?: string): { stroke: string; bg: string } {
  const candidates = COLOR_PAIRS.filter((p) => p.stroke !== prevStroke);
  const pool = candidates.length > 0 ? candidates : COLOR_PAIRS;
  return pool[Math.floor(Math.random() * pool.length)]!;
}

function shuffledPalette(): Array<{ stroke: string; bg: string }> {
  const copy = [...COLOR_PAIRS];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

type ActorId = "maya" | "liam" | "noah";

const ACTOR_IDS: readonly ActorId[] = ["maya", "liam", "noah"];

const ACTOR_META: Record<
  ActorId,
  { name: string; color: string; initialPos: [number, number] }
> = {
  maya: { name: "Maya", color: "#D97706", initialPos: [54, 210] },
  liam: { name: "Liam", color: "#0D9488", initialPos: [380, 64] },
  noah: { name: "Noah", color: "#2563EB", initialPos: [250, 260] },
};

interface DrawStep {
  actor: ActorId;
  targetId: string;
  labelId?: string;
  durationMs: number;
}

interface PresetBundle {
  preset: ShowcasePreset;
  elements: CanvasElement[];
  steps: DrawStep[];
  totalDrawMs: number;
}

function buildLabeledBox(
  kind: "rectangle" | "ellipse" | "diamond",
  x: number,
  y: number,
  width: number,
  height: number,
  label: string,
  bg: string,
  stroke = "#09090B",
  roughness = 1,
): [CanvasElement, TextElement] {
  const shape = createElement(kind, { x, y, width, height });
  shape.backgroundColor = bg;
  shape.strokeColor = stroke;
  shape.roughness = roughness;
  const text = createElement("text", { x, y, width, height, text: label }) as TextElement;
  text.containerId = shape.id;
  text.fontSize = 13;
  text.textAlign = "center";
  text.verticalAlign = "middle";
  text.autoResize = false;
  shape.boundElements = [{ id: text.id, type: "text" }];
  return [shape, text];
}

function connectBoxes(from: CanvasElement, to: CanvasElement, color: string): ArrowElement {
  const fx = from.x + from.width + 6;
  const fy = from.y + from.height / 2;
  const tx = to.x - 6;
  const ty = to.y + to.height / 2;
  const dx = tx - fx;
  const dy = ty - fy;
  const a = createElement("arrow", {
    x: fx,
    y: fy,
    width: Math.abs(dx),
    height: Math.abs(dy),
    points: [
      [0, 0],
      [dx, dy],
    ],
  }) as ArrowElement;
  a.startBinding = { elementId: from.id, focus: 0, gap: 6 };
  a.endBinding = { elementId: to.id, focus: 0, gap: 6 };
  a.strokeColor = color;
  return a;
}

function connectVertical(from: CanvasElement, to: CanvasElement, color: string): ArrowElement {
  const fx = from.x + from.width / 2;
  const fy = from.y + from.height + 6;
  const tx = to.x + to.width / 2;
  const ty = to.y - 6;
  const dx = tx - fx;
  const dy = ty - fy;
  const a = createElement("arrow", {
    x: fx,
    y: fy,
    width: Math.abs(dx),
    height: Math.abs(dy),
    points: [
      [0, 0],
      [dx, dy],
    ],
  }) as ArrowElement;
  a.startBinding = { elementId: from.id, focus: 0, gap: 6 };
  a.endBinding = { elementId: to.id, focus: 0, gap: 6 };
  a.strokeColor = color;
  return a;
}

function finalizeBundle(
  preset: ShowcasePreset,
  elements: CanvasElement[],
  rawSteps: Array<{ actor: ActorId; targetId: string; labelId?: string }>,
): PresetBundle {
  const byId = new Map(elements.map((e) => [e.id, e]));
  const steps: DrawStep[] = rawSteps.map((s) => {
    const target = byId.get(s.targetId);
    const hasText =
      Boolean(s.labelId) ||
      (target && "text" in target && typeof target.text === "string" && target.text.length > 0);
    return {
      ...s,
      durationMs: hasText ? 1180 : 700,
    };
  });
  const totalDrawMs = steps.reduce((acc, s) => acc + s.durationMs, 0);
  return { preset, elements, steps, totalDrawMs };
}

function buildPresetBundle(preset: ShowcasePreset, randomize = false): PresetBundle {
  const p = randomize ? shuffledPalette() : [...COLOR_PAIRS];
  const c0 = p[0]!;
  const c1p = p[1]!;
  const c2p = p[2]!;
  const c3p = p[3]!;
  const c4p = p[4]!;

  if (preset === "mindmap") {
    const [root, rt] = buildLabeledBox("rectangle", 24, 136, 136, 54, "Launch Plan", c0.bg, c0.stroke);
    const [c1, c1t] = buildLabeledBox("rectangle", 224, 34, 144, 46, "User Flows", c1p.bg, c1p.stroke);
    const [c2, c2t] = buildLabeledBox("rectangle", 224, 108, 144, 46, "Live Review", c2p.bg, c2p.stroke);
    const [c3, c3t] = buildLabeledBox("rectangle", 224, 182, 144, 46, "Team Notes", c3p.bg, c3p.stroke);
    const [c4, c4t] = buildLabeledBox("rectangle", 224, 256, 144, 46, "QA Pass", c4p.bg, c4p.stroke);

    const a1 = connectBoxes(root, c1, c1p.stroke);
    const a2 = connectBoxes(root, c2, c2p.stroke);
    const a3 = connectBoxes(root, c3, c3p.stroke);
    const a4 = connectBoxes(root, c4, c4p.stroke);

    const note = createElement("sticky", {
      x: 410,
      y: 102,
      width: 158,
      height: 118,
      text: "Tab adds a branch\nEnter adds a sibling",
    });
    note.backgroundColor = c1p.bg;

    return finalizeBundle(
      preset,
      [root, rt, c1, c1t, c2, c2t, c3, c3t, c4, c4t, a1, a2, a3, a4, note],
      [
        { actor: "maya", targetId: root.id, labelId: rt.id },
        { actor: "liam", targetId: c1.id, labelId: c1t.id },
        { actor: "liam", targetId: a1.id },
        { actor: "noah", targetId: c2.id, labelId: c2t.id },
        { actor: "noah", targetId: a2.id },
        { actor: "maya", targetId: c3.id, labelId: c3t.id },
        { actor: "maya", targetId: a3.id },
        { actor: "liam", targetId: c4.id, labelId: c4t.id },
        { actor: "liam", targetId: a4.id },
        { actor: "noah", targetId: note.id },
      ],
    );
  }

  if (preset === "arch") {
    const [client, clientT] = buildLabeledBox("rectangle", 24, 126, 126, 62, "Browser UI", c0.bg, c0.stroke);
    const [edge, edgeT] = buildLabeledBox("diamond", 204, 114, 124, 86, "Edge Sync", c1p.bg, c1p.stroke);
    const [room, roomT] = buildLabeledBox("rectangle", 386, 52, 148, 58, "Live Room", c2p.bg, c2p.stroke);
    const [db, dbT] = buildLabeledBox("ellipse", 386, 186, 148, 62, "Local Store", c3p.bg, c3p.stroke);

    const a1 = connectBoxes(client, edge, c0.stroke);
    const a2 = connectBoxes(edge, room, c2p.stroke);
    const a3 = connectBoxes(edge, db, c3p.stroke);
    const a4 = connectVertical(room, db, c1p.stroke);

    return finalizeBundle(
      preset,
      [client, clientT, edge, edgeT, room, roomT, db, dbT, a1, a2, a3, a4],
      [
        { actor: "maya", targetId: client.id, labelId: clientT.id },
        { actor: "liam", targetId: edge.id, labelId: edgeT.id },
        { actor: "noah", targetId: a1.id },
        { actor: "liam", targetId: room.id, labelId: roomT.id },
        { actor: "noah", targetId: a2.id },
        { actor: "maya", targetId: db.id, labelId: dbT.id },
        { actor: "maya", targetId: a3.id },
        { actor: "noah", targetId: a4.id },
      ],
    );
  }

  if (preset === "sprint") {
    const [col1, col1T] = buildLabeledBox("rectangle", 22, 34, 162, 248, "", "transparent", "#A1A1AA", 0);
    const [col2, col2T] = buildLabeledBox("rectangle", 204, 34, 162, 248, "", "transparent", "#A1A1AA", 0);
    const [col3, col3T] = buildLabeledBox("rectangle", 386, 34, 162, 248, "", "transparent", "#A1A1AA", 0);
    const [h1, h1T] = buildLabeledBox("rectangle", 36, 46, 134, 34, "Backlog", c0.bg, c0.stroke, 0);
    const [h2, h2T] = buildLabeledBox("rectangle", 218, 46, 134, 34, "Building", c1p.bg, c1p.stroke, 0);
    const [h3, h3T] = buildLabeledBox("rectangle", 400, 46, 134, 34, "Shipped", c2p.bg, c2p.stroke, 0);

    const s1 = createElement("sticky", { x: 38, y: 98, width: 130, height: 74, text: "Vector Snap\nGuides" });
    s1.backgroundColor = c0.bg;
    const s2 = createElement("sticky", { x: 38, y: 188, width: 130, height: 74, text: "Elbow Arrow\nRouting" });
    s2.backgroundColor = c3p.bg;
    const s3 = createElement("sticky", { x: 220, y: 98, width: 130, height: 74, text: "Voice Huddle\nSync" });
    s3.backgroundColor = c4p.bg;
    const s4 = createElement("sticky", { x: 402, y: 98, width: 130, height: 74, text: "SVG & JSON\nExport" });
    s4.backgroundColor = c2p.bg;

    const flow = connectBoxes(h2, h3, c2p.stroke);

    return finalizeBundle(
      preset,
      [col1, col1T, col2, col2T, col3, col3T, h1, h1T, h2, h2T, h3, h3T, s1, s2, s3, s4, flow],
      [
        { actor: "maya", targetId: col1.id },
        { actor: "maya", targetId: h1.id, labelId: h1T.id },
        { actor: "liam", targetId: col2.id },
        { actor: "liam", targetId: h2.id, labelId: h2T.id },
        { actor: "noah", targetId: col3.id },
        { actor: "noah", targetId: h3.id, labelId: h3T.id },
        { actor: "liam", targetId: s1.id },
        { actor: "maya", targetId: s2.id },
        { actor: "noah", targetId: s3.id },
        { actor: "maya", targetId: s4.id },
        { actor: "noah", targetId: flow.id },
      ],
    );
  }

  if (preset === "wireframe") {
    const frame = createElement("rectangle", { x: 26, y: 26, width: 356, height: 274 });
    frame.backgroundColor = "transparent";
    frame.strokeColor = "#52525B";
    frame.roughness = 0;

    const [nav, navT] = buildLabeledBox(
      "rectangle",
      42,
      44,
      324,
      40,
      "Home  ·  Templates  ·  Go live",
      c0.bg,
      c0.stroke,
      0,
    );
    const [cardA, cardAT] = buildLabeledBox("rectangle", 42, 102, 152, 114, "Draft Canvas", c1p.bg, c1p.stroke);
    const [cardB, cardBT] = buildLabeledBox("rectangle", 214, 102, 152, 114, "Live Room", c2p.bg, c2p.stroke);
    const [cta, ctaT] = buildLabeledBox("rectangle", 42, 234, 144, 44, "Start drawing", c3p.bg, c3p.stroke);

    const note = createElement("sticky", {
      x: 404,
      y: 86,
      width: 158,
      height: 126,
      text: "Mock screens fast,\nthen share a link",
    });
    note.backgroundColor = c4p.bg;
    const link = connectBoxes(cardB, note, c3p.stroke);

    return finalizeBundle(
      preset,
      [frame, nav, navT, cardA, cardAT, cardB, cardBT, cta, ctaT, note, link],
      [
        { actor: "maya", targetId: frame.id },
        { actor: "maya", targetId: nav.id, labelId: navT.id },
        { actor: "liam", targetId: cardA.id, labelId: cardAT.id },
        { actor: "noah", targetId: cardB.id, labelId: cardBT.id },
        { actor: "liam", targetId: cta.id, labelId: ctaT.id },
        { actor: "noah", targetId: note.id },
        { actor: "maya", targetId: link.id },
      ],
    );
  }

  // Default: "flow" — clean 4-part flowchart with decision diamond & sticky note
  const [r1, t1] = buildLabeledBox("rectangle", 20, 62, 128, 66, "1. Sketch", c0.bg, c0.stroke);
  const [d1, dt1] = buildLabeledBox("diamond", 198, 52, 124, 86, "Review?", c1p.bg, c1p.stroke);
  const [r3, t3] = buildLabeledBox("ellipse", 374, 62, 144, 66, "3. Go Live", c2p.bg, c2p.stroke);
  const a1 = connectBoxes(r1, d1, c0.stroke);
  const a2 = connectBoxes(d1, r3, c2p.stroke);

  const sticky = createElement("sticky", {
    x: 164,
    y: 192,
    width: 194,
    height: 102,
    text: "Drop shapes & arrows.\nInvite peers in 1 click.",
  });
  sticky.backgroundColor = c3p.bg;
  const a3 = connectVertical(d1, sticky, c1p.stroke);

  return finalizeBundle(
    preset,
    [r1, t1, d1, dt1, r3, t3, a1, a2, sticky, a3],
    [
      { actor: "maya", targetId: r1.id, labelId: t1.id },
      { actor: "liam", targetId: d1.id, labelId: dt1.id },
      { actor: "maya", targetId: a1.id },
      { actor: "noah", targetId: r3.id, labelId: t3.id },
      { actor: "noah", targetId: a2.id },
      { actor: "liam", targetId: sticky.id },
      { actor: "noah", targetId: a3.id },
    ],
  );
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function computeShowcaseViewport(w: number, h: number, hasLeftInspector: boolean): ViewportState {
  const leftReserve = w >= 768 ? (hasLeftInspector ? 236 : 70) : 56;
  const rightReserve = 24;
  const availW = Math.max(260, w - leftReserve - rightReserve);
  const availH = Math.max(240, h - 76);
  const zoom = Math.min(1.02, Math.max(0.54, Math.min(availW / 590, availH / 330)));
  const scrollX = (leftReserve + availW / 2) / zoom - 282;
  const scrollY = (h / 2) / zoom - 166;
  return { scrollX, scrollY, zoom };
}

export function LandingMiniCanvas({ theme }: { theme: "light" | "dark" }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const staticRef = useRef<HTMLCanvasElement | null>(null);
  const overlayRef = useRef<HTMLCanvasElement | null>(null);

  const bundleRef = useRef<PresetBundle>(buildPresetBundle("flow"));
  const elementsRef = useRef<CanvasElement[]>(bundleRef.current.elements);
  const selectedIdsRef = useRef<string[]>([]);
  const toolRef = useRef<MiniTool>("select");
  const hasInteractedRef = useRef(false);
  const presetRef = useRef<ShowcasePreset>("flow");
  const stepStartRef = useRef<number>(typeof performance !== "undefined" ? performance.now() : 0);
  const manualStyleRef = useRef(false);

  const styleDefaultsRef = useRef<{
    strokeColor: string;
    backgroundColor: string;
    fillStyle: FillStyle;
    roughness: number;
  }>({
    strokeColor: COLOR_PAIRS[0]!.stroke,
    backgroundColor: COLOR_PAIRS[0]!.bg,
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
  const lastFrameElementsRef = useRef<CanvasElement[]>([]);

  const [boardTitle, setBoardTitle] = useState<string>(PRESET_TITLES.flow);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [hasSelection, setHasSelection] = useState(false);
  const [tool, setTool] = useState<MiniTool>("select");
  const [activeStroke, setActiveStroke] = useState(COLOR_PAIRS[0]!.stroke);
  const [activeBg, setActiveBg] = useState(COLOR_PAIRS[0]!.bg);
  const [activeFill, setActiveFill] = useState<FillStyle>("solid");
  const [activeRough, setActiveRough] = useState<number>(1);

  const showStyleInspector = tool !== "select" || hasSelection;
  const showStyleRef = useRef(showStyleInspector);
  useEffect(() => {
    toolRef.current = tool;
  }, [tool]);
  useEffect(() => {
    showStyleRef.current = showStyleInspector;
    scheduleRef.current();
  }, [showStyleInspector]);

  const randomizeNextDrawStyle = useCallback(() => {
    const nextPair = pickRandomColorPair(styleDefaultsRef.current.strokeColor);
    styleDefaultsRef.current = {
      ...styleDefaultsRef.current,
      strokeColor: nextPair.stroke,
      backgroundColor: nextPair.bg,
    };
    setActiveStroke(nextPair.stroke);
    setActiveBg(nextPair.bg);
  }, []);

  const stopDemoAndRevealFull = useCallback(() => {
    if (!hasInteractedRef.current) {
      hasInteractedRef.current = true;
      setHasInteracted(true);
      const source =
        lastFrameElementsRef.current.length > 0
          ? lastFrameElementsRef.current
          : elementsRef.current;
      elementsRef.current = source.map((el) =>
        "text" in el && typeof el.text === "string" && el.text.endsWith("|")
          ? bumpElementVersion({ ...el, text: el.text.slice(0, -1) } as CanvasElement)
          : el,
      );
      scheduleRef.current();
    }
  }, []);

  const replayShowcase = useCallback(() => {
    const fresh = buildPresetBundle(presetRef.current, true);
    bundleRef.current = fresh;
    elementsRef.current = fresh.elements;
    lastFrameElementsRef.current = [];
    selectedIdsRef.current = [];
    setHasSelection(false);
    setTool("select");
    toolRef.current = "select";
    hasInteractedRef.current = false;
    setHasInteracted(false);
    stepStartRef.current = performance.now();
    scheduleRef.current();
  }, []);

  const handleSelectTool = useCallback(
    (nextTool: MiniTool) => {
      stopDemoAndRevealFull();
      setTool(nextTool);
      if (nextTool !== "select" && !manualStyleRef.current) {
        randomizeNextDrawStyle();
      }
    },
    [randomizeNextDrawStyle, stopDemoAndRevealFull],
  );

  const applyStyle = (
    patch: Partial<{
      strokeColor: string;
      backgroundColor: string;
      fillStyle: FillStyle;
      roughness: number;
    }>,
  ) => {
    stopDemoAndRevealFull();
    manualStyleRef.current = true;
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

  useEffect(() => {
    const container = containerRef.current;
    const sCanvas = staticRef.current;
    const oCanvas = overlayRef.current;
    if (!container || !sCanvas || !oCanvas) return;

    let rafId = 0;
    const holdMs = 1900;

    const buildAnimatedFrame = (now: number) => {
      const bundle = bundleRef.current;
      const elapsed = Math.max(0, now - stepStartRef.current);

      if (elapsed >= bundle.totalDrawMs + holdMs) {
        const nextIdx = (PRESET_ORDER.indexOf(presetRef.current) + 1) % PRESET_ORDER.length;
        const nextPreset = PRESET_ORDER[nextIdx]!;
        presetRef.current = nextPreset;
        setBoardTitle(PRESET_TITLES[nextPreset]);
        const nextBundle = buildPresetBundle(nextPreset, true);
        bundleRef.current = nextBundle;
        elementsRef.current = nextBundle.elements;
        stepStartRef.current = now;
        return buildAnimatedFrame(now);
      }

      const inHold = elapsed >= bundle.totalDrawMs;
      let activeStepIdx = bundle.steps.length - 1;
      let stepElapsed = 0;
      if (!inHold) {
        let acc = 0;
        for (let i = 0; i < bundle.steps.length; i += 1) {
          const d = bundle.steps[i]!.durationMs;
          if (elapsed < acc + d || i === bundle.steps.length - 1) {
            activeStepIdx = i;
            stepElapsed = elapsed - acc;
            break;
          }
          acc += d;
        }
      }

      const activeStep = bundle.steps[activeStepIdx]!;
      const rawT = inHold ? 1 : Math.min(1, stepElapsed / activeStep.durationMs);

      // Track cursor rest & live positions uniformly across Maya, Liam & Noah
      const actorState: Record<
        ActorId,
        { pos: [number, number]; prev: [number, number]; sel: string[] }
      > = {
        maya: { pos: [...ACTOR_META.maya.initialPos], prev: [...ACTOR_META.maya.initialPos], sel: [] },
        liam: { pos: [...ACTOR_META.liam.initialPos], prev: [...ACTOR_META.liam.initialPos], sel: [] },
        noah: { pos: [...ACTOR_META.noah.initialPos], prev: [...ACTOR_META.noah.initialPos], sel: [] },
      };

      const visibleIds = new Set<string>();
      for (let i = 0; i < (inHold ? bundle.steps.length : activeStepIdx); i += 1) {
        const st = bundle.steps[i]!;
        visibleIds.add(st.targetId);
        if (st.labelId) visibleIds.add(st.labelId);
        const target = bundle.elements.find((e) => e.id === st.targetId);
        if (target) {
          const endPt: [number, number] =
            target.type === "arrow" && target.points.length >= 2
              ? [
                  target.x + target.points[target.points.length - 1]![0],
                  target.y + target.points[target.points.length - 1]![1],
                ]
              : [target.x + target.width, target.y + target.height];
          actorState[st.actor].pos = endPt;
          actorState[st.actor].prev = endPt;
        }
      }

      const frameElements: CanvasElement[] = [];
      const activeTarget = bundle.elements.find((e) => e.id === activeStep.targetId);

      // Phase split: travel (0..0.22), draw (0.22..0.66), type characters (0.66..1.0)
      const hasText =
        Boolean(activeStep.labelId) ||
        (activeTarget &&
          "text" in activeTarget &&
          typeof activeTarget.text === "string" &&
          activeTarget.text.length > 0);
      const drawEnd = hasText ? 0.66 : 0.96;
      const travelEnd = 0.22;

      for (const el of bundle.elements) {
        if (visibleIds.has(el.id)) {
          frameElements.push(el);
          continue;
        }

        if (!inHold && el.id === activeStep.targetId) {
          const curActor = actorState[activeStep.actor];

          if (rawT < travelEnd) {
            // Phase 1: Cursor travels visibly to the start anchor
            const tt = easeInOut(rawT / travelEnd);
            curActor.pos = [
              lerp(curActor.prev[0], el.x, tt),
              lerp(curActor.prev[1], el.y, tt),
            ];
            continue;
          }

          const drawT = easeOutCubic(Math.min(1, (rawT - travelEnd) / (drawEnd - travelEnd)));

          if (el.type === "arrow" || el.type === "line") {
            const last = el.points[el.points.length - 1] ?? [0, 0];
            const px = last[0] * drawT;
            const py = last[1] * drawT;
            frameElements.push({
              ...el,
              width: Math.max(2, Math.abs(px)),
              height: Math.max(2, Math.abs(py)),
              points: [el.points[0] ?? [0, 0], [px, py]] as [number, number][],
              versionNonce: Math.floor(now / 32),
            });
            curActor.pos = [el.x + px, el.y + py];
            curActor.sel = [el.id];
          } else {
            const w = Math.max(14, el.width * drawT);
            const h = Math.max(14, el.height * drawT);
            let partialText: string | undefined = "text" in el ? "" : undefined;
            if ("text" in el && typeof el.text === "string" && rawT >= drawEnd) {
              const typeT = Math.min(1, (rawT - drawEnd) / (1 - drawEnd));
              const chars = Math.max(1, Math.ceil(el.text.length * typeT));
              const caret = typeT < 0.96 ? "|" : "";
              partialText = `${el.text.slice(0, chars)}${caret}`;
            }

            const animated = {
              ...el,
              width: w,
              height: h,
              ...("text" in el ? { text: partialText ?? "" } : {}),
              versionNonce: rawT < drawEnd ? Math.floor(now / 32) : el.versionNonce,
            } as CanvasElement;
            frameElements.push(animated);

            curActor.pos =
              rawT < drawEnd
                ? [el.x + w, el.y + h]
                : [el.x + el.width * 0.65, el.y + el.height * 0.72];
            curActor.sel = [el.id];
          }
        } else if (!inHold && activeStep.labelId && el.id === activeStep.labelId && rawT >= drawEnd) {
          // Phase 3: Character-by-character typing for container-bound text labels
          const typeT = Math.min(1, (rawT - drawEnd) / (1 - drawEnd));
          if (el.type === "text") {
            const chars = Math.max(1, Math.ceil(el.text.length * typeT));
            const caret = typeT < 0.95 ? "|" : "";
            frameElements.push({
              ...el,
              text: `${el.text.slice(0, chars)}${caret}`,
              versionNonce: Math.floor(now / 32),
            });
          } else {
            frameElements.push(el);
          }
        }
      }

      const isTyping = !inHold && hasText && rawT >= drawEnd;
      const collaborators: CollaboratorPresence[] = ACTOR_IDS.map((actorId) => ({
        clientId: `demo-${actorId}`,
        userId: `demo-${actorId}`,
        name: ACTOR_META[actorId].name,
        avatarUrl: null,
        color: ACTOR_META[actorId].color,
        role: "editor",
        inVoice: false,
        isMuted: true,
        isSpeaking: false,
        listenOnly: false,
        selectedElementIds: actorState[actorId].sel,
        followingClientId: null,
      }));

      const cursors: Record<string, CursorPayload> = Object.fromEntries(
        ACTOR_IDS.map((actorId) => [
          `demo-${actorId}`,
          {
            x: actorState[actorId].pos[0],
            y: actorState[actorId].pos[1],
            pointerDown: !inHold && activeStep.actor === actorId && rawT >= travelEnd && !isTyping,
          },
        ]),
      );

      return { frameElements, collaborators, cursors };
    };

    const renderFrame = (now: number) => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      const { dpr } = setupHiDPICanvas(sCanvas, w, h);
      setupHiDPICanvas(oCanvas, w, h);
      const sCtx = sCanvas.getContext("2d");
      const oCtx = oCanvas.getContext("2d");
      if (!sCtx || !oCtx) return;

      const vp = computeShowcaseViewport(w, h, showStyleRef.current);

      if (!hasInteractedRef.current) {
        const { frameElements, collaborators, cursors } = buildAnimatedFrame(now);
        lastFrameElementsRef.current = frameElements;
        renderStaticScene(sCtx, frameElements, {
          viewport: vp,
          cssWidth: w,
          cssHeight: h,
          dpr,
          theme,
          gridEnabled: true,
          gridSize: 20,
        });
        renderInteractiveOverlay(oCtx, frameElements, {
          viewport: vp,
          cssWidth: w,
          cssHeight: h,
          dpr,
          theme,
          selectedIds: [],
          collaborators,
          cursors,
        });
        rafId = requestAnimationFrame(renderFrame);
        return;
      }

      renderStaticScene(sCtx, elementsRef.current, {
        viewport: vp,
        cssWidth: w,
        cssHeight: h,
        dpr,
        theme,
        gridEnabled: true,
        gridSize: 20,
      });

      renderInteractiveOverlay(oCtx, elementsRef.current, {
        viewport: vp,
        cssWidth: w,
        cssHeight: h,
        dpr,
        theme,
        selectedIds: selectedIdsRef.current,
      });
    };

    const schedule = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(renderFrame);
    };
    scheduleRef.current = schedule;

    rafId = requestAnimationFrame(renderFrame);
    if (typeof document !== "undefined" && "fonts" in document) {
      void document.fonts.load('500 14px "Virgil"').then(() => {
        if (hasInteractedRef.current) schedule();
      }).catch(() => {});
    }
    window.addEventListener("resize", schedule);

    const getPos = (e: PointerEvent): [number, number] => {
      const rect = oCanvas.getBoundingClientRect();
      const vp = computeShowcaseViewport(container.clientWidth, container.clientHeight, showStyleRef.current);
      return screenToScene(e.clientX - rect.left, e.clientY - rect.top, vp);
    };

    const onDown = (e: PointerEvent) => {
      stopDemoAndRevealFull();
      oCanvas.setPointerCapture(e.pointerId);
      const [x, y] = getPos(e);
      const t = toolRef.current;

      if (t === "select") {
        const hit =
          getElementAtPoint(elementsRef.current, x, y, 1, false) ??
          getElementAtPoint(elementsRef.current, x, y, 1, true);
        selectedIdsRef.current = hit ? [hit.id] : [];
        setHasSelection(Boolean(hit));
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
        setHasSelection(true);
        dragRef.current = { kind: "linear", id: arr.id, sx: x, sy: y };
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
      setHasSelection(true);
      dragRef.current = { kind: "draw", id: el.id, sx: x, sy: y };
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
      const endedKind = dragRef.current.kind;
      if (endedKind === "draw" && dragRef.current.id) {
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
      if (endedKind === "draw" || endedKind === "linear" || endedKind === "freedraw") {
        manualStyleRef.current = false;
        randomizeNextDrawStyle();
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
  }, [randomizeNextDrawStyle, stopDemoAndRevealFull, theme]);

  return (
    <div
      id="studio-showcase"
      className={`relative overflow-hidden rounded-3xl border p-3 shadow-[var(--shadow-popover)] backdrop-blur-md sm:p-5 ${
        theme === "dark"
          ? "border-[var(--border-subtle)] bg-[radial-gradient(ellipse_at_top,#17171b_0%,#09090b_70%)]"
          : "border-zinc-200/90 bg-[radial-gradient(ellipse_85%_60%_at_50%_0%,rgba(235,155,22,0.08)_0%,rgba(255,255,255,0.94)_62%,#FFFFFF_100%)]"
      }`}
    >
      <div className="overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] shadow-[0_24px_60px_-16px_rgba(9,9,11,0.18)] dark:shadow-[0_24px_60px_-16px_rgba(0,0,0,0.85)]">
        {/* Clean macOS + Arcdraw App Window Header */}
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5">
          <div className="flex items-center gap-3">
            {/* Apple macOS Traffic-Light Buttons */}
            <div className="flex items-center gap-1.5" aria-hidden="true">
              <span className="h-3 w-3 rounded-full bg-[#FF5F57] ring-1 ring-black/10" />
              <span className="h-3 w-3 rounded-full bg-[#FEBC2E] ring-1 ring-black/10" />
              <span className="h-3 w-3 rounded-full bg-[#28C840] ring-1 ring-black/10" />
            </div>

            <span
              data-testid="hero-board-title"
              className="text-xs font-semibold tracking-tight text-[var(--text-primary)]"
            >
              {boardTitle}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={replayShowcase}
              title="Replay showcase"
              aria-label="Replay showcase"
              data-testid="hero-replay-btn"
              className="t-interactive flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <Link
              href="/board?id=sandbox"
              onClick={stopDemoAndRevealFull}
              className="t-interactive inline-flex h-7 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-2.5 text-[11px] font-semibold text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)]"
            >
              <Radio className="h-3 w-3" />
              Go live
            </Link>
          </div>
        </div>

        {/* Interactive Canvas Surface matching Arcdraw's real workspace */}
        <div ref={containerRef} className="relative h-[420px] w-full sm:h-[470px]">
          <canvas ref={staticRef} className="absolute inset-0 block" />
          <canvas ref={overlayRef} className="absolute inset-0 block cursor-crosshair touch-none" />

          {/* Left Vertical Drafting Rail (matches /board CanvasToolbar) */}
          <div className="pointer-events-auto absolute left-3 top-1/2 z-10 flex -translate-y-1/2 flex-col gap-1 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 p-1 shadow-[var(--shadow-island)] backdrop-blur-md">
            {(
              [
                ["select", MousePointer2, "Select"],
                ["rectangle", Square, "Rectangle"],
                ["diamond", Diamond, "Diamond"],
                ["ellipse", Circle, "Ellipse"],
                ["arrow", ArrowUpRight, "Arrow"],
                ["freedraw", Pencil, "Draw"],
                ["sticky", StickyNote, "Sticky note"],
              ] as const
            ).map(([id, Icon, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => handleSelectTool(id)}
                title={label}
                aria-label={label}
                className={`t-interactive flex h-8 w-8 items-center justify-center rounded-lg ${
                  tool === id
                    ? "bg-[var(--bg-active-tool)] text-[var(--text-accent)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
              </button>
            ))}
          </div>

          {/* Left-Docked Style Inspector (matches /board StyleInspector beside left rail) */}
          {showStyleInspector && (
            <aside className="pointer-events-auto absolute left-[60px] top-1/2 z-10 hidden w-44 -translate-y-1/2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 p-2.5 text-xs shadow-[var(--shadow-island)] backdrop-blur-md md:block">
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
                        ? "border-transparent ring-2 ring-[var(--accent)] ring-offset-1 ring-offset-[var(--bg-surface)]"
                        : "border-[var(--border-strong)]"
                    }`}
                  />
                ))}
              </div>

              <p className="mt-2.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Background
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
                        ? "border-transparent ring-2 ring-[var(--accent)] ring-offset-1 ring-offset-[var(--bg-surface)]"
                        : "border-[var(--border-strong)]"
                    }`}
                  />
                ))}
              </div>

              <div className="mt-2.5 grid grid-cols-2 gap-1">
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
          )}

          {/* Bottom-Left Pages Pill (matches /board bottom-left) */}
          <div className="pointer-events-auto absolute bottom-3 left-3 z-10 hidden items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 p-1 text-[11px] font-medium shadow-[var(--shadow-island)] sm:flex">
            <Layers className="ml-1.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
            <span className="rounded-lg bg-[var(--bg-active-tool)] px-2.5 py-1 text-[var(--accent)]">
              Page 1
            </span>
          </div>

          {/* Bottom-Center Open Full Board CTA */}
          <Link
            href="/board?id=sandbox"
            onClick={stopDemoAndRevealFull}
            className="t-interactive pointer-events-auto absolute bottom-3 left-1/2 z-10 inline-flex h-9 -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-foreground)] shadow-[var(--shadow-island)] hover:bg-[var(--accent-hover)]"
          >
            Open full board
            <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
          </Link>

          {/* Bottom-Right Compact Controls: Map | Green Save Dot | ? (matches /board bottom-right) */}
          <div className="pointer-events-auto absolute bottom-3 right-3 z-10 flex items-center gap-0.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 p-1 shadow-[var(--shadow-island)]">
            <button
              type="button"
              onClick={stopDemoAndRevealFull}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
              title="Minimap"
              aria-label="Minimap"
            >
              <MapIcon className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={stopDemoAndRevealFull}
              className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-[var(--bg-muted)]"
              title={hasInteracted ? "Editing locally" : "Saving on this device"}
              aria-label="Save status"
            >
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-emerald-500/25" />
            </button>
            <Link
              href="/board?id=sandbox"
              onClick={stopDemoAndRevealFull}
              title="Open shortcuts & editor"
              aria-label="Open shortcuts and editor"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
            >
              <HelpCircle className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
