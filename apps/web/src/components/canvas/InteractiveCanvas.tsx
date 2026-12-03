"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Copy, Layers, Lock, Plus, Trash2, Type as TypeIcon, Unlock } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type {
  ArrowElement,
  CanvasElement,
  LineElement,
  MindmapNodeElement,
  Point,
  TextElement,
  ViewportState,
} from "@unamed/shared";
import {
  addMindmapChild,
  addMindmapSibling,
  applyElementStyle,
  bumpElementVersion,
  cleanupBindingsAfterDeletion,
  computeEdgeAnchorPoint,
  computeMoveSnaps,
  createElement,
  extractElementStyle,
  findBindingTarget,
  getArrowMidpoint,
  getCommonBounds,
  getElementAtPoint,
  getElementRawBounds,
  getElementsInMarquee,
  getStickyVoteBadgeLocalBounds,
  getTransformHandleCursor,
  hitTestElement,
  hitTestQuickConnector,
  hitTestTransformHandle,
  measureTextBounds,
  moveElements,
  panViewport,
  pickSelectElementAtPoint,
  pointToSegmentDistance,
  renderInteractiveOverlay,
  renderStaticScene,
  resizeElementsFromSnapshot,
  resolveThemeColor,
  rotateElementsFromSnapshot,
  sceneToScreen,
  screenToScene,
  setupHiDPICanvas,
  shapeCache,
  syncBoundTextPositions,
  updateBoundArrows,
  zoomAtPoint,
  type Bounds,
  type LaserTrailPoint,
  type SnapGuide,
  type TransformHandleType,
} from "@/engine";
import { useCanvasStore, type CanvasToolType } from "@/stores/canvasStore";
import { useViewportStore } from "@/stores/viewportStore";
import { useUiStore } from "@/stores/uiStore";
import { useCollabStore } from "@/stores/collabStore";
import { localStorageAdapter } from "@/lib/localStorageAdapter";

interface TextEditorState {
  elementId: string | null;
  containerId: string | null;
  codeBlockId?: string | null;
  arrowLabelId?: string | null;
  transparent?: boolean;
  singleLineEnterCommit?: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
  fontFamily: "hand" | "sans" | "mono";
  textAlign: "left" | "center" | "right";
  color: string;
  initialValue: string;
}

type DragInteraction =
  | { kind: "none" }
  | { kind: "pan"; lastX: number; lastY: number }
  | { kind: "marquee"; startX: number; startY: number }
  | {
      kind: "move";
      startX: number;
      startY: number;
      snapshot: CanvasElement[];
      selectedSet: Set<string>;
    }
  | {
      kind: "resize";
      handle: Exclude<TransformHandleType, "rotation">;
      startX: number;
      startY: number;
      initialBounds: Bounds;
      snapshot: CanvasElement[];
      selectedSet: Set<string>;
    }
  | {
      kind: "rotate";
      centerX: number;
      centerY: number;
      startAngle: number;
      snapshot: CanvasElement[];
      selectedSet: Set<string>;
    }
  | {
      kind: "create-shape";
      elementId: string;
      startX: number;
      startY: number;
      snapshot: CanvasElement[];
    }
  | {
      kind: "create-linear";
      elementId: string;
      startX: number;
      startY: number;
      startBindingId: string | null;
      snapshot: CanvasElement[];
    }
  | {
      kind: "create-freedraw";
      elementId: string;
      originX: number;
      originY: number;
      snapshot: CanvasElement[];
    }
  | {
      kind: "edit-linear-point";
      elementId: string;
      pointIndex: number;
      snapshot: CanvasElement[];
    }
  | {
      kind: "erase";
      erasedIds: Set<string>;
      snapshot: CanvasElement[];
    }
  | {
      kind: "laser";
      trailIndex: number;
    };

export interface InteractiveCanvasProps {
  currentUserId?: string;
  hideSelectionBar?: boolean;
  onCursorMove?: (sceneX: number, sceneY: number, pointerDown: boolean, cursorChat?: string) => void;
  onLaserTrail?: (trail: LaserTrailPoint[]) => void;
  onDropCommentPin?: (sceneX: number, sceneY: number) => void;
  onOpenTour?: () => void;
  onOpenShortcuts?: () => void;
  onContextMenu?: (pos: { x: number; y: number; sceneX: number; sceneY: number }) => void;
  onSceneCommitted?: (elements: CanvasElement[]) => void;
}

const TOOL_SHORTCUTS: Record<string, CanvasToolType> = {
  v: "select",
  "1": "select",
  h: "hand",
  r: "rectangle",
  "2": "rectangle",
  d: "diamond",
  "3": "diamond",
  o: "ellipse",
  "4": "ellipse",
  a: "arrow",
  "5": "arrow",
  l: "line",
  "6": "line",
  p: "freedraw",
  "7": "freedraw",
  t: "text",
  "8": "text",
  s: "sticky",
  x: "code-block",
  f: "frame",
  c: "comment",
  i: "image",
  e: "eraser",
  k: "laser",
  m: "mindmap",
};

export function InteractiveCanvas({
  currentUserId = "local",
  hideSelectionBar = false,
  onCursorMove,
  onLaserTrail,
  onDropCommentPin,
  onOpenTour,
  onOpenShortcuts,
  onContextMenu,
  onSceneCommitted,
}: InteractiveCanvasProps) {
  const staticCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textAreaRef = useRef<HTMLTextAreaElement | null>(null);

  const elements = useCanvasStore((s) => s.elements);
  const activePageId = useCanvasStore((s) => s.activePageId);
  const selectedIds = useCanvasStore((s) => s.selectedIds);
  const activeTool = useCanvasStore((s) => s.activeTool);
  const readOnly = useCanvasStore((s) => s.readOnly);
  const appState = useCanvasStore((s) => s.appState);
  const theme = useUiStore((s) => s.theme);

  const viewport = useViewportStore();
  const collaborators = useCollabStore((s) => s.collaborators);
  const cursors = useCollabStore((s) => s.cursors);
  const localClientId = useCollabStore((s) => s.clientId);
  const remoteLaserTrails = useCollabStore((s) => s.remoteLaserTrails);

  const dragRef = useRef<DragInteraction>({ kind: "none" });
  const spacePressedRef = useRef(false);
  const hoveredIdRef = useRef<string | null>(null);
  const bindingCandidateIdRef = useRef<string | null>(null);
  const marqueeRef = useRef<Bounds | null>(null);
  const snapGuidesRef = useRef<SnapGuide[]>([]);
  const erasedPreviewRef = useRef<Set<string>>(new Set());
  const laserTrailsRef = useRef<LaserTrailPoint[][]>([]);
  const linearEditIdRef = useRef<string | null>(null);
  const lastPointerSceneRef = useRef<[number, number]>([200, 200]);
  const cursorChatTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [textEditor, setTextEditor] = useState<TextEditorState | null>(null);
  const [textValue, setTextValue] = useState("");
  const textEditorRef = useRef<TextEditorState | null>(null);
  const textValueRef = useRef("");
  const isCommittingTextRef = useRef(false);
  const [cursorStyle, setCursorStyle] = useState("default");

  const activateTextEditor = useCallback((next: TextEditorState, initialText: string) => {
    isCommittingTextRef.current = false;
    textEditorRef.current = next;
    textValueRef.current = initialText;
    setTextValue(initialText);
    setTextEditor(next);
  }, []);
  const [cursorChatOpen, setCursorChatOpen] = useState(false);
  const [cursorChatValue, setCursorChatValue] = useState("");

  const getViewportSnapshot = (): ViewportState => ({
    scrollX: useViewportStore.getState().scrollX,
    scrollY: useViewportStore.getState().scrollY,
    zoom: useViewportStore.getState().zoom,
  });

  const scheduleRenderRef = useRef<() => void>(() => {});

  // Core dual-layer render pass
  useEffect(() => {
    let rafId = 0;

    const renderFrame = () => {
      const staticCanvas = staticCanvasRef.current;
      const overlayCanvas = overlayCanvasRef.current;
      if (!staticCanvas || !overlayCanvas) return;

      const w = window.innerWidth;
      const h = window.innerHeight;
      const { dpr } = setupHiDPICanvas(staticCanvas, w, h);
      setupHiDPICanvas(overlayCanvas, w, h);

      const sCtx = staticCanvas.getContext("2d");
      const oCtx = overlayCanvas.getContext("2d");
      if (!sCtx || !oCtx) return;

      const st = useCanvasStore.getState();
      const vp = getViewportSnapshot();
      const currentTheme = useUiStore.getState().theme;
      const collabState = useCollabStore.getState();
      const pageElements = st.elements.filter(
        (el) => (el.pageId ?? "page-1") === st.activePageId,
      );

      renderStaticScene(sCtx, pageElements, {
        viewport: vp,
        cssWidth: w,
        cssHeight: h,
        dpr,
        theme: currentTheme,
        gridEnabled: st.appState.gridEnabled,
        gridSize: st.appState.gridSize,
        editingElementId: textEditor?.elementId ?? textEditor?.containerId ?? null,
        hoveredElementId: hoveredIdRef.current,
        selectedIds: st.selectedIds,
        erasedPreviewIds: erasedPreviewRef.current,
        onImageReady: () => scheduleRenderRef.current(),
      });

      const remoteLaserPoints = collabState.remoteLaserTrails.map((t) => t.points);

      renderInteractiveOverlay(oCtx, pageElements, {
        viewport: vp,
        cssWidth: w,
        cssHeight: h,
        dpr,
        theme: currentTheme,
        selectedIds: st.selectedIds,
        hoveredId: hoveredIdRef.current,
        bindingCandidateId: bindingCandidateIdRef.current,
        marqueeBounds: marqueeRef.current,
        snapGuides: snapGuidesRef.current,
        laserTrails: [...laserTrailsRef.current, ...remoteLaserPoints],
        collaborators: collabState.collaborators,
        cursors: collabState.cursors,
        localClientId: collabState.clientId,
      });

      // Draw linear control points if editing a line/arrow
      if (linearEditIdRef.current) {
        const linearEl = st.elements.find(
          (e) => e.id === linearEditIdRef.current && (e.type === "line" || e.type === "arrow") && !e.isDeleted,
        ) as ArrowElement | LineElement | undefined;
        if (linearEl) {
          oCtx.save();
          oCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
          oCtx.scale(vp.zoom, vp.zoom);
          oCtx.translate(vp.scrollX, vp.scrollY);
          const r = 5 / vp.zoom;
          for (let i = 0; i < linearEl.points.length; i += 1) {
            const [px, py] = linearEl.points[i]!;
            const gx = linearEl.x + px;
            const gy = linearEl.y + py;
            oCtx.beginPath();
            oCtx.arc(gx, gy, r, 0, Math.PI * 2);
            oCtx.fillStyle = "#FFFFFF";
            oCtx.fill();
            oCtx.strokeStyle = "#EB9B16";
            oCtx.lineWidth = 2 / vp.zoom;
            oCtx.stroke();

            if (i < linearEl.points.length - 1) {
              const [nx, ny] = linearEl.points[i + 1]!;
              oCtx.beginPath();
              oCtx.arc((gx + linearEl.x + nx) / 2, (gy + linearEl.y + ny) / 2, r * 0.72, 0, Math.PI * 2);
              oCtx.fillStyle = "rgba(235, 155, 22, 0.28)";
              oCtx.fill();
              oCtx.stroke();
            }
          }
          oCtx.restore();
        }
      }

      // Prune decayed laser trails & continue animating while active
      const now = Date.now();
      laserTrailsRef.current = laserTrailsRef.current
        .map((trail) => trail.filter((pt) => now - pt.ts < 950))
        .filter((trail) => trail.length > 0);
      if (laserTrailsRef.current.length > 0) {
        scheduleRenderRef.current();
      }
    };

    scheduleRenderRef.current = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(renderFrame);
    };

    scheduleRenderRef.current();
    window.addEventListener("resize", scheduleRenderRef.current);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", scheduleRenderRef.current);
    };
  }, [
    elements,
    activePageId,
    selectedIds,
    theme,
    appState,
    viewport,
    collaborators,
    cursors,
    localClientId,
    remoteLaserTrails,
    textEditor,
  ]);

  useEffect(() => {
    if (typeof document === "undefined" || !("fonts" in document)) return;
    let cancelled = false;
    void document.fonts
      .load('500 18px "Virgil"')
      .then(() => {
        if (!cancelled) scheduleRenderRef.current();
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const commitTextEditor = useCallback(() => {
    const active = textEditorRef.current;
    if (!active || isCommittingTextRef.current) return;
    isCommittingTextRef.current = true;
    textEditorRef.current = null;

    try {
      const rawValue = textValueRef.current;
      const trimmed = rawValue.trimEnd();
      const st = useCanvasStore.getState();

      if (active.codeBlockId) {
        const next = st.elements.map((e) =>
          e.id === active.codeBlockId && e.type === "code-block"
            ? bumpElementVersion({ ...e, code: rawValue })
            : e,
        );
        st.setElements(next, true);
        onSceneCommitted?.(next);
        scheduleRenderRef.current();
        return;
      }

      if (active.arrowLabelId) {
        const next = st.elements.map((e) =>
          e.id === active.arrowLabelId && e.type === "arrow"
            ? bumpElementVersion({ ...e, label: trimmed })
            : e,
        );
        st.setElements(next, true);
        onSceneCommitted?.(next);
        scheduleRenderRef.current();
        return;
      }

      if (active.containerId) {
        const target = st.elements.find((e) => e.id === active.containerId);
        if (target && (target.type === "sticky" || target.type === "mindmap-node")) {
          const next = st.elements.map((e) =>
            e.id === target.id ? bumpElementVersion({ ...e, text: trimmed }) : e,
          );
          st.setElements(next, true);
          onSceneCommitted?.(next);
          scheduleRenderRef.current();
          return;
        }

        // Container-bound text element
        const existingBound = st.elements.find(
          (e) => e.type === "text" && e.containerId === active.containerId && !e.isDeleted,
        ) as TextElement | undefined;

        if (existingBound) {
          const clearing = trimmed.length === 0;
          const next = st.elements.map((e) => {
            if (e.id === existingBound.id) {
              return bumpElementVersion({
                ...e,
                text: trimmed,
                isDeleted: clearing,
                ...(target?.pageId ? { pageId: target.pageId } : {}),
              });
            }
            if (clearing && target && e.id === target.id && e.boundElements) {
              return bumpElementVersion({
                ...e,
                boundElements: e.boundElements.filter((b) => b.id !== existingBound.id),
              });
            }
            return e;
          });
          st.setElements(next, true);
          onSceneCommitted?.(next);
        } else if (trimmed.length > 0 && target) {
          const boundText = createElement("text", {
            x: target.x,
            y: target.y,
            width: target.width,
            height: target.height,
            text: trimmed,
            pageId: target.pageId ?? st.activePageId,
            appState: st.appState,
          }) as TextElement;
          boundText.containerId = target.id;
          boundText.textAlign = "center";
          boundText.verticalAlign = "middle";
          boundText.autoResize = false;

          const next = st.elements.map((e) =>
            e.id === target.id
              ? bumpElementVersion({
                  ...e,
                  boundElements: [...(e.boundElements ?? []), { id: boundText.id, type: "text" }],
                })
              : e,
          );
          const committed = [...next, boundText];
          st.setElements(committed, true);
          onSceneCommitted?.(committed);
        }
        scheduleRenderRef.current();
        return;
      }

      if (active.elementId) {
        const next = st.elements.map((e) => {
          if (e.id !== active.elementId || e.type !== "text") return e;
          if (trimmed.length === 0) {
            return bumpElementVersion({ ...e, isDeleted: true });
          }
          const measured = measureTextBounds(trimmed, e.fontSize, e.fontFamily, e.lineHeight);
          return bumpElementVersion({
            ...e,
            text: trimmed,
            width: measured.width,
            height: measured.height,
          });
        });
        st.setElements(next, true);
        onSceneCommitted?.(next);
        scheduleRenderRef.current();
      } else if (trimmed.length > 0) {
        const fontSize = active.fontSize || st.appState.currentItemFontSize;
        const fontFamily = active.fontFamily || st.appState.currentItemFontFamily;
        const measured = measureTextBounds(trimmed, fontSize, fontFamily, 1.35);
        const newText = createElement("text", {
          x: active.x,
          y: active.y,
          width: measured.width,
          height: measured.height,
          text: trimmed,
          pageId: st.activePageId,
          appState: st.appState,
        });
        const committed = [...st.elements, newText];
        st.setElements(committed, true);
        st.setSelectedIds([newText.id]);
        if (!st.toolLocked) st.setActiveTool("select");
        onSceneCommitted?.(committed);
        scheduleRenderRef.current();
      } else if (!st.toolLocked && st.activeTool === "text") {
        st.setActiveTool("select");
      }
    } finally {
      setTextEditor(null);
      isCommittingTextRef.current = false;
    }
  }, [onSceneCommitted]);

  const openTextEditorForElement = useCallback(
    (el: CanvasElement) => {
      const st = useCanvasStore.getState();
      if (st.readOnly || el.locked) return;

      if (el.type === "text") {
        activateTextEditor(
          {
            elementId: el.id,
            containerId: el.containerId,
            x: el.x,
            y: el.y,
            width: Math.max(120, el.width),
            height: Math.max(36, el.height),
            fontSize: el.fontSize,
            fontFamily: el.fontFamily,
            textAlign: el.textAlign,
            color: el.strokeColor,
            initialValue: el.text,
          },
          el.text,
        );
        return;
      }

      if (el.type === "sticky" || el.type === "mindmap-node") {
        activateTextEditor(
          {
            elementId: null,
            containerId: el.id,
            transparent: true,
            singleLineEnterCommit: el.type === "mindmap-node",
            x: el.x + 10,
            y: el.y + 10,
            width: Math.max(88, el.width - 20),
            height: Math.max(28, el.height - 20),
            fontSize: el.fontSize,
            fontFamily: el.fontFamily,
            textAlign: "center",
            color:
              el.type === "sticky"
                ? useUiStore.getState().theme === "dark"
                  ? "#FEF3C7"
                  : "#18181B"
                : el.strokeColor,
            initialValue: el.text,
          },
          el.text,
        );
        return;
      }

      if (el.type === "code-block") {
        activateTextEditor(
          {
            elementId: null,
            containerId: null,
            codeBlockId: el.id,
            transparent: true,
            x: el.x + 36,
            y: el.y + 34,
            width: Math.max(180, el.width - 44),
            height: Math.max(80, el.height - 42),
            fontSize: el.fontSize,
            fontFamily: "mono",
            textAlign: "left",
            color: el.strokeColor,
            initialValue: el.code,
          },
          el.code,
        );
        return;
      }

      if (el.type === "arrow") {
        const [mx, my] = getArrowMidpoint(el);
        activateTextEditor(
          {
            elementId: null,
            containerId: null,
            arrowLabelId: el.id,
            singleLineEnterCommit: true,
            x: el.x + mx - 70,
            y: el.y + my - 16,
            width: 140,
            height: 32,
            fontSize: 13,
            fontFamily: "sans",
            textAlign: "center",
            color: el.strokeColor,
            initialValue: el.label ?? "",
          },
          el.label ?? "",
        );
        return;
      }

      if (el.type === "rectangle" || el.type === "ellipse" || el.type === "diamond") {
        const bound = st.elements.find(
          (item) => item.type === "text" && item.containerId === el.id && !item.isDeleted,
        ) as TextElement | undefined;
        const b = getElementRawBounds(el);
        const editorH = Math.min(Math.max(32, b.height - 16), Math.max(32, b.height * 0.65));
        activateTextEditor(
          {
            elementId: bound?.id ?? null,
            containerId: el.id,
            transparent: true,
            singleLineEnterCommit: false,
            x: b.minX + 8,
            y: b.minY + (b.height - editorH) / 2,
            width: Math.max(88, b.width - 16),
            height: editorH,
            fontSize: bound?.fontSize ?? st.appState.currentItemFontSize,
            fontFamily: bound?.fontFamily ?? st.appState.currentItemFontFamily,
            textAlign: "center",
            color: el.strokeColor,
            initialValue: bound?.text ?? "",
          },
          bound?.text ?? "",
        );
      }
    },
    [activateTextEditor],
  );

  useEffect(() => {
    if (!textEditor) return;
    const raf = requestAnimationFrame(() => {
      const el = textAreaRef.current;
      if (!el) return;
      el.focus();
      const len = el.value.length;
      el.setSelectionRange(len, len);
    });
    return () => cancelAnimationFrame(raf);
  }, [textEditor]);

  const insertImageFile = useCallback(
    async (file: File, sceneX?: number, sceneY?: number) => {
      if (useCanvasStore.getState().readOnly) return;
      const stored = await localStorageAdapter.upload(file);
      const img = new Image();
      img.onload = () => {
        shapeCache.setImage(stored.fileId, img);
        const vp = getViewportSnapshot();
        const center =
          sceneX !== undefined && sceneY !== undefined
            ? [sceneX, sceneY]
            : screenToScene(window.innerWidth / 2, window.innerHeight / 2, vp);
        const maxDim = 360;
        const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight, 1));
        const w = Math.max(60, Math.round(img.naturalWidth * scale));
        const h = Math.max(60, Math.round(img.naturalHeight * scale));

        const st = useCanvasStore.getState();
        const el = createElement("image", {
          x: center[0]! - w / 2,
          y: center[1]! - h / 2,
          width: w,
          height: h,
          fileId: stored.fileId,
          pageId: st.activePageId,
          appState: st.appState,
        });
        const next = [...st.elements, el];
        st.setElements(next, true);
        st.setSelectedIds([el.id]);
        st.setActiveTool("select");
        onSceneCommitted?.(next);
      };
      img.src = stored.url;
    },
    [onSceneCommitted],
  );

  // Keyboard shortcuts & OS clipboard image paste
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable;
      if (inInput) return;

      if (e.code === "Space") {
        e.preventDefault();
        spacePressedRef.current = true;
        setCursorStyle("grab");
        return;
      }

      const mod = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();
      const st = useCanvasStore.getState();

      if (mod && key === "k") {
        e.preventDefault();
        useUiStore.getState().setCommandPaletteOpen(true);
        return;
      }
      if (e.key === "?") {
        e.preventDefault();
        onOpenShortcuts?.();
        return;
      }
      if (mod && key === "z") {
        e.preventDefault();
        if (e.shiftKey) st.redo();
        else st.undo();
        onSceneCommitted?.(useCanvasStore.getState().elements);
        return;
      }
      if (mod && !e.shiftKey && key === "y") {
        e.preventDefault();
        st.redo();
        onSceneCommitted?.(useCanvasStore.getState().elements);
        return;
      }
      if (mod && !e.shiftKey && !e.altKey && key === "a") {
        e.preventDefault();
        linearEditIdRef.current = null;
        st.selectAllOnActivePage();
        scheduleRenderRef.current();
        return;
      }
      if (mod && key === "d") {
        e.preventDefault();
        st.duplicateSelected();
        onSceneCommitted?.(useCanvasStore.getState().elements);
        return;
      }
      if (mod && key === "c" && !e.altKey) {
        st.copySelected();
        return;
      }
      if (mod && key === "x") {
        st.copySelected();
        st.deleteSelected();
        onSceneCommitted?.(useCanvasStore.getState().elements);
        return;
      }
      if (mod && e.altKey && key === "c") {
        const first = st.elements.find((el) => st.selectedIds.includes(el.id));
        if (first) st.setCopiedStyle(extractElementStyle(first));
        return;
      }
      if (mod && e.altKey && key === "v" && st.copiedStyle) {
        e.preventDefault();
        const styled = applyElementStyle(st.elements, st.selectedIds, st.copiedStyle);
        if (styled.some((el, i) => el !== st.elements[i])) {
          st.setElements(styled, true);
          onSceneCommitted?.(styled);
        }
        return;
      }
      if (mod && key === "g") {
        e.preventDefault();
        if (e.shiftKey) st.ungroupSelected();
        else st.groupSelected();
        onSceneCommitted?.(useCanvasStore.getState().elements);
        return;
      }
      if (mod && e.shiftKey && key === "l") {
        e.preventDefault();
        st.toggleLockSelected();
        onSceneCommitted?.(useCanvasStore.getState().elements);
        return;
      }
      if (e.key === "Tab" || e.key === "Enter") {
        const selectedMindmap = st.elements.find(
          (el) =>
            st.selectedIds.includes(el.id) &&
            el.type === "mindmap-node" &&
            !el.isDeleted &&
            !el.locked,
        );
        if (selectedMindmap) {
          e.preventDefault();
          const res =
            e.key === "Tab"
              ? addMindmapChild(st.elements, selectedMindmap.id)
              : addMindmapSibling(st.elements, selectedMindmap.id);
          if (res.newNodeId) {
            st.setElements(res.elements, true);
            st.setSelectedIds([res.newNodeId]);
            onSceneCommitted?.(res.elements);
          }
          return;
        }
        if (e.key === "Enter" && !e.shiftKey && !mod && st.selectedIds.length === 1) {
          const singleEl = st.elements.find(
            (el) => el.id === st.selectedIds[0] && !el.isDeleted,
          );
          if (
            singleEl &&
            !singleEl.locked &&
            singleEl.type !== "image" &&
            singleEl.type !== "frame" &&
            singleEl.type !== "freedraw"
          ) {
            e.preventDefault();
            openTextEditorForElement(singleEl);
            return;
          }
        }
      }
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        linearEditIdRef.current = null;
        st.deleteSelected();
        onSceneCommitted?.(useCanvasStore.getState().elements);
        return;
      }
      if (
        !mod &&
        !e.altKey &&
        st.selectedIds.length > 0 &&
        (e.key === "ArrowUp" ||
          e.key === "ArrowDown" ||
          e.key === "ArrowLeft" ||
          e.key === "ArrowRight")
      ) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        st.nudgeSelected(dx, dy);
        onSceneCommitted?.(useCanvasStore.getState().elements);
        return;
      }
      if (e.key === "Escape") {
        linearEditIdRef.current = null;
        st.setSelectedIds([]);
        st.setActiveTool("select");
        scheduleRenderRef.current();
        return;
      }

      if (e.key === "/") {
        e.preventDefault();
        setCursorChatOpen(true);
        return;
      }

      if (!mod && !e.altKey && TOOL_SHORTCUTS[key]) {
        const tool = TOOL_SHORTCUTS[key]!;
        if (tool === "image") {
          fileInputRef.current?.click();
          return;
        }
        st.setActiveTool(tool);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        spacePressedRef.current = false;
        setCursorStyle("default");
      }
    };

    const onPaste = async (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.tagName === "INPUT" || target?.tagName === "TEXTAREA") return;

      const items = e.clipboardData?.items;
      if (items) {
        for (const item of Array.from(items)) {
          if (item.type.startsWith("image/")) {
            const file = item.getAsFile();
            if (file) {
              e.preventDefault();
              await insertImageFile(file);
              return;
            }
          }
        }
      }

      const st = useCanvasStore.getState();
      if (st.copiedElements.length > 0) {
        st.pasteCopied();
        onSceneCommitted?.(useCanvasStore.getState().elements);
      }
    };

    const onTriggerImage = () => fileInputRef.current?.click();
    window.addEventListener("arcdraw:insert-image", onTriggerImage);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("paste", onPaste);
    return () => {
      window.removeEventListener("arcdraw:insert-image", onTriggerImage);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("paste", onPaste);
    };
  }, [insertImageFile, onOpenShortcuts, onSceneCommitted, openTextEditorForElement]);

  // Pointer & wheel interactions
  useEffect(() => {
    const overlay = overlayCanvasRef.current;
    if (!overlay) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const vp = getViewportSnapshot();
      if (e.ctrlKey || e.metaKey) {
        const factor = e.deltaY < 0 ? 1.08 : 0.92;
        useViewportStore.getState().setViewport(zoomAtPoint(vp, e.clientX, e.clientY, vp.zoom * factor));
      } else {
        useViewportStore.getState().setViewport(panViewport(vp, -e.deltaX, -e.deltaY));
      }
      scheduleRenderRef.current();
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button === 2) return; // Context menu handled separately

      // Excalidraw parity: clicking outside active text box commits & cleanly exits text edit mode
      if (textEditorRef.current) {
        commitTextEditor();
        return;
      }

      overlay.setPointerCapture(e.pointerId);

      const vp = getViewportSnapshot();
      const [sx, sy] = screenToScene(e.clientX, e.clientY, vp);
      lastPointerSceneRef.current = [sx, sy];
      const st = useCanvasStore.getState();
      const pageElements = st.elements.filter(
        (el) => (el.pageId ?? "page-1") === st.activePageId,
      );

      // Middle mouse, Spacebar, or Hand tool -> Pan
      if (e.button === 1 || spacePressedRef.current || st.activeTool === "hand") {
        dragRef.current = { kind: "pan", lastX: e.clientX, lastY: e.clientY };
        setCursorStyle("grabbing");
        return;
      }

      if (st.activeTool === "comment") {
        onDropCommentPin?.(sx, sy);
        if (!st.toolLocked) st.setActiveTool("select");
        return;
      }

      if (st.activeTool === "laser") {
        const idx = laserTrailsRef.current.length;
        laserTrailsRef.current.push([{ x: sx, y: sy, ts: Date.now() }]);
        dragRef.current = { kind: "laser", trailIndex: idx };
        scheduleRenderRef.current();
        return;
      }

      if (st.readOnly) {
        dragRef.current = { kind: "pan", lastX: e.clientX, lastY: e.clientY };
        return;
      }

      if (st.activeTool === "eraser") {
        dragRef.current = {
          kind: "erase",
          erasedIds: new Set(),
          snapshot: structuredClone(st.elements),
        };
        return;
      }

      if (st.activeTool === "text") {
        // Clicking an existing unlocked editable shape/text with Text tool edits that element (Excalidraw parity)
        const hit = pickSelectElementAtPoint(pageElements, sx, sy, vp.zoom);
        if (
          hit &&
          !hit.locked &&
          hit.type !== "image" &&
          hit.type !== "frame" &&
          hit.type !== "freedraw" &&
          hit.type !== "line"
        ) {
          openTextEditorForElement(hit);
          return;
        }
        activateTextEditor(
          {
            elementId: null,
            containerId: null,
            x: sx,
            y: sy,
            width: 180,
            height: 36,
            fontSize: st.appState.currentItemFontSize,
            fontFamily: st.appState.currentItemFontFamily,
            textAlign: st.appState.currentItemTextAlign,
            color: st.appState.currentItemStrokeColor,
            initialValue: "",
          },
          "",
        );
        return;
      }

      if (st.activeTool === "mindmap") {
        const newNode = createElement("mindmap-node", {
          x: sx - 75,
          y: sy - 22,
          text: "Central Idea",
          pageId: st.activePageId,
          appState: st.appState,
        }) as MindmapNodeElement;
        const next = [...st.elements, newNode];
        st.setElements(next, true);
        st.setSelectedIds([newNode.id]);
        if (!st.toolLocked) st.setActiveTool("select");
        onSceneCommitted?.(next);
        openTextEditorForElement(newNode);
        return;
      }

      if (st.activeTool === "code-block") {
        const block = createElement("code-block", {
          x: sx - 180,
          y: sy - 105,
          width: 360,
          height: 210,
          pageId: st.activePageId,
          appState: st.appState,
        });
        const next = [...st.elements, block];
        st.setElements(next, true);
        st.setSelectedIds([block.id]);
        if (!st.toolLocked) st.setActiveTool("select");
        onSceneCommitted?.(next);
        return;
      }

      if (st.activeTool === "select") {
        // Check linear control point handles first if editing a line/arrow
        if (linearEditIdRef.current) {
          const linearEl = st.elements.find(
            (item) => item.id === linearEditIdRef.current && (item.type === "line" || item.type === "arrow"),
          ) as ArrowElement | LineElement | undefined;
          if (linearEl) {
            const threshold = 9 / vp.zoom;
            for (let i = 0; i < linearEl.points.length; i += 1) {
              const [px, py] = linearEl.points[i]!;
              if (Math.hypot(sx - (linearEl.x + px), sy - (linearEl.y + py)) <= threshold) {
                dragRef.current = {
                  kind: "edit-linear-point",
                  elementId: linearEl.id,
                  pointIndex: i,
                  snapshot: structuredClone(st.elements),
                };
                return;
              }
            }
            for (let i = 0; i < linearEl.points.length - 1; i += 1) {
              const [ax, ay] = linearEl.points[i]!;
              const [bx, by] = linearEl.points[i + 1]!;
              const mx = linearEl.x + (ax + bx) / 2;
              const my = linearEl.y + (ay + by) / 2;
              if (Math.hypot(sx - mx, sy - my) <= threshold) {
                const insertedPoints: Point[] = [
                  ...linearEl.points.slice(0, i + 1),
                  [mx - linearEl.x, my - linearEl.y],
                  ...linearEl.points.slice(i + 1),
                ];
                const snapshot = structuredClone(st.elements);
                const next = st.elements.map((item) =>
                  item.id === linearEl.id ? bumpElementVersion({ ...linearEl, points: insertedPoints }) : item,
                );
                st.replaceElementsTransient(next);
                dragRef.current = {
                  kind: "edit-linear-point",
                  elementId: linearEl.id,
                  pointIndex: i + 1,
                  snapshot,
                };
                return;
              }
            }
          }
          linearEditIdRef.current = null;
        }

        // Check 4-side quick-connector pull dots first on single-selected unlocked shape
        const selectedEls = pageElements.filter(
          (el) => !el.isDeleted && st.selectedIds.includes(el.id),
        );
        if (selectedEls.length === 1) {
          const single = selectedEls[0]!;
          const connectorDot = hitTestQuickConnector(single, sx, sy, vp.zoom);
          if (connectorDot) {
            const snapshot = structuredClone(st.elements);
            const anchor = computeEdgeAnchorPoint(single, connectorDot.x, connectorDot.y, 6);
            const dx = sx - anchor[0];
            const dy = sy - anchor[1];
            const arr = createElement("arrow", {
              x: anchor[0],
              y: anchor[1],
              width: Math.abs(dx),
              height: Math.abs(dy),
              points: [
                [0, 0],
                [dx, dy],
              ],
              pageId: st.activePageId,
              appState: st.appState,
            }) as ArrowElement;
            arr.startBinding = { elementId: single.id, focus: 0, gap: 6 };
            st.replaceElementsTransient([...st.elements, arr]);
            dragRef.current = {
              kind: "create-linear",
              elementId: arr.id,
              startX: anchor[0],
              startY: anchor[1],
              startBindingId: single.id,
              snapshot,
            };
            return;
          }
        }

        // Check transform handles on current unlocked selection
        const anyUnlockedSelected = selectedEls.some((el) => !el.locked);
        const common = anyUnlockedSelected ? getCommonBounds(selectedEls) : null;
        if (common) {
          const single = selectedEls.length === 1 ? selectedEls[0]! : null;
          const box = single ? getElementRawBounds(single) : common;
          const handle = hitTestTransformHandle(box, single?.angle ?? 0, sx, sy, vp.zoom);
          if (handle === "rotation") {
            const cx = (box.minX + box.maxX) / 2;
            const cy = (box.minY + box.maxY) / 2;
            dragRef.current = {
              kind: "rotate",
              centerX: cx,
              centerY: cy,
              startAngle: Math.atan2(sy - cy, sx - cx),
              snapshot: structuredClone(st.elements),
              selectedSet: new Set(st.selectedIds),
            };
            return;
          }
          if (handle) {
            dragRef.current = {
              kind: "resize",
              handle,
              startX: sx,
              startY: sy,
              initialBounds: box,
              snapshot: structuredClone(st.elements),
              selectedSet: new Set(st.selectedIds),
            };
            return;
          }
        }

        // Hit-test elements on active page (nested/filled first, then hollow interior fallback)
        const hit = pickSelectElementAtPoint(pageElements, sx, sy, vp.zoom);
        if (hit) {
          if (hit.type === "sticky") {
            const vb = getStickyVoteBadgeLocalBounds(hit);
            const lx = sx - hit.x;
            const ly = sy - hit.y;
            if (lx >= vb.x && lx <= vb.x + vb.width && ly >= vb.y && ly <= vb.y + vb.height) {
              st.toggleStickyVote(hit.id, currentUserId);
              onSceneCommitted?.(useCanvasStore.getState().elements);
              return;
            }
          }
          let targetIds = [hit.id];
          if (hit.groupIds.length > 0) {
            const topGroup = hit.groupIds[hit.groupIds.length - 1]!;
            targetIds = pageElements
              .filter((el) => !el.isDeleted && el.groupIds.includes(topGroup))
              .map((el) => el.id);
          }

          let nextSelected: string[];
          if (e.shiftKey) {
            const already = st.selectedIds.includes(hit.id);
            nextSelected = already
              ? st.selectedIds.filter((id) => !targetIds.includes(id))
              : Array.from(new Set([...st.selectedIds, ...targetIds]));
          } else if (st.selectedIds.includes(hit.id)) {
            nextSelected = st.selectedIds;
          } else {
            nextSelected = targetIds;
          }

          if (linearEditIdRef.current && !nextSelected.includes(linearEditIdRef.current)) {
            linearEditIdRef.current = null;
          }
          st.setSelectedIds(nextSelected);

          const hasMovable = pageElements.some(
            (el) => !el.isDeleted && nextSelected.includes(el.id) && !el.locked,
          );
          if (!hasMovable) {
            return;
          }

          const expandedMoveSet = new Set(nextSelected);
          // Move bound text & unlocked frame children along with their container
          for (const el of pageElements) {
            if (el.isDeleted || el.locked) continue;
            if (el.type === "text" && el.containerId && expandedMoveSet.has(el.containerId)) {
              expandedMoveSet.add(el.id);
            }
            if (el.frameId && expandedMoveSet.has(el.frameId)) {
              expandedMoveSet.add(el.id);
            }
          }

          dragRef.current = {
            kind: "move",
            startX: sx,
            startY: sy,
            snapshot: structuredClone(st.elements),
            selectedSet: expandedMoveSet,
          };
          return;
        }

        linearEditIdRef.current = null;
        if (!e.shiftKey) st.setSelectedIds([]);
        dragRef.current = { kind: "marquee", startX: sx, startY: sy };
        return;
      }

      // Creation tools
      if (st.activeTool === "freedraw") {
        const snapshot = structuredClone(st.elements);
        const el = createElement("freedraw", {
          x: sx,
          y: sy,
          points: [[0, 0]],
          pageId: st.activePageId,
          appState: st.appState,
        });
        st.replaceElementsTransient([...st.elements, el]);
        dragRef.current = {
          kind: "create-freedraw",
          elementId: el.id,
          originX: sx,
          originY: sy,
          snapshot,
        };
        return;
      }

      if (st.activeTool === "arrow" || st.activeTool === "line") {
        const snapshot = structuredClone(st.elements);
        const startTarget = findBindingTarget(pageElements, sx, sy, new Set(), vp.zoom);
        const anchor = startTarget ? computeEdgeAnchorPoint(startTarget, sx, sy, 6) : [sx, sy];
        const el = createElement(st.activeTool, {
          x: anchor[0]!,
          y: anchor[1]!,
          points: [
            [0, 0],
            [0, 0],
          ],
          pageId: st.activePageId,
          appState: st.appState,
        }) as ArrowElement | LineElement;
        if (startTarget) {
          el.startBinding = { elementId: startTarget.id, focus: 0, gap: 6 };
        }
        st.replaceElementsTransient([...st.elements, el]);
        dragRef.current = {
          kind: "create-linear",
          elementId: el.id,
          startX: anchor[0]!,
          startY: anchor[1]!,
          startBindingId: startTarget?.id ?? null,
          snapshot,
        };
        return;
      }

      // Rectangular / geometric creation
      if (
        st.activeTool === "rectangle" ||
        st.activeTool === "ellipse" ||
        st.activeTool === "diamond" ||
        st.activeTool === "sticky" ||
        st.activeTool === "frame"
      ) {
        const snapshot = structuredClone(st.elements);
        const el = createElement(st.activeTool, {
          x: sx,
          y: sy,
          width: 1,
          height: 1,
          pageId: st.activePageId,
          appState: st.appState,
        });
        st.replaceElementsTransient([...st.elements, el]);
        dragRef.current = {
          kind: "create-shape",
          elementId: el.id,
          startX: sx,
          startY: sy,
          snapshot,
        };
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const vp = getViewportSnapshot();
      const [sx, sy] = screenToScene(e.clientX, e.clientY, vp);
      lastPointerSceneRef.current = [sx, sy];
      onCursorMove?.(sx, sy, e.buttons > 0);

      const drag = dragRef.current;
      const st = useCanvasStore.getState();

      if (drag.kind === "none") {
        const pageEls = st.elements.filter(
          (el) => (el.pageId ?? "page-1") === st.activePageId,
        );
        const hit =
          st.activeTool === "select"
            ? pickSelectElementAtPoint(pageEls, sx, sy, vp.zoom)
            : getElementAtPoint(pageEls, sx, sy, vp.zoom);
        const nextHover = hit?.id ?? null;
        if (nextHover !== hoveredIdRef.current) {
          hoveredIdRef.current = nextHover;
          scheduleRenderRef.current();
        }

        // Dynamic interactive cursor cues
        if (!spacePressedRef.current && st.activeTool === "select") {
          const selectedEls = pageEls.filter(
            (el) => !el.isDeleted && st.selectedIds.includes(el.id),
          );
          const anyUnlockedSelected = selectedEls.some((el) => !el.locked);
          if (
            selectedEls.length === 1 &&
            anyUnlockedSelected &&
            hitTestQuickConnector(selectedEls[0]!, sx, sy, vp.zoom)
          ) {
            setCursorStyle("crosshair");
            return;
          }
          const common = anyUnlockedSelected ? getCommonBounds(selectedEls) : null;
          if (common) {
            const single = selectedEls.length === 1 ? selectedEls[0]! : null;
            const box = single ? getElementRawBounds(single) : common;
            const handle = hitTestTransformHandle(box, single?.angle ?? 0, sx, sy, vp.zoom);
            if (handle) {
              setCursorStyle(getTransformHandleCursor(handle, single?.angle ?? 0));
              return;
            }
          }
          if (hit?.type === "sticky") {
            const vb = getStickyVoteBadgeLocalBounds(hit);
            const lx = sx - hit.x;
            const ly = sy - hit.y;
            if (lx >= vb.x && lx <= vb.x + vb.width && ly >= vb.y && ly <= vb.y + vb.height) {
              setCursorStyle("pointer");
              return;
            }
          }
          setCursorStyle(hit && !hit.locked ? "move" : "default");
        }
        return;
      }

      if (drag.kind === "pan") {
        const dx = e.clientX - drag.lastX;
        const dy = e.clientY - drag.lastY;
        drag.lastX = e.clientX;
        drag.lastY = e.clientY;
        useViewportStore.getState().setViewport(panViewport(vp, dx, dy));
        scheduleRenderRef.current();
        return;
      }

      if (drag.kind === "laser") {
        const trail = laserTrailsRef.current[drag.trailIndex];
        if (trail) {
          trail.push({ x: sx, y: sy, ts: Date.now() });
        }
        scheduleRenderRef.current();
        return;
      }

      if (drag.kind === "marquee") {
        const minX = Math.min(drag.startX, sx);
        const minY = Math.min(drag.startY, sy);
        const maxX = Math.max(drag.startX, sx);
        const maxY = Math.max(drag.startY, sy);
        marqueeRef.current = { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
        const pageEls = st.elements.filter(
          (el) => !el.isDeleted && (el.pageId ?? "page-1") === st.activePageId,
        );
        const inside = getElementsInMarquee(pageEls, marqueeRef.current);
        // Prefer unlocked items when marquee covers unlocked + locked together (Excalidraw parity)
        const unlockedInside = inside.filter((el) => !el.locked);
        const picked = unlockedInside.length > 0 ? unlockedInside : inside;
        const expandedIds = new Set(picked.map((el) => el.id));
        for (const el of picked) {
          if (el.groupIds.length > 0) {
            const topGroup = el.groupIds[el.groupIds.length - 1]!;
            for (const member of pageEls) {
              if (member.groupIds.includes(topGroup)) {
                expandedIds.add(member.id);
              }
            }
          }
        }
        st.setSelectedIds(Array.from(expandedIds));
        scheduleRenderRef.current();
        return;
      }

      if (drag.kind === "move") {
        let rawDx = sx - drag.startX;
        let rawDy = sy - drag.startY;
        if (e.shiftKey) {
          if (Math.abs(rawDx) > Math.abs(rawDy)) rawDy = 0;
          else rawDx = 0;
        }
        const moving = drag.snapshot.filter((el) => drag.selectedSet.has(el.id));
        const snapped = computeMoveSnaps(moving, drag.snapshot, rawDx, rawDy, vp.zoom, {
          gridSnap: e.altKey,
          gridSize: st.appState.gridSize,
          activePageId: st.activePageId,
        });
        snapGuidesRef.current = snapped.guides;

        let moved = moveElements(drag.snapshot, drag.selectedSet, snapped.dx, snapped.dy);
        moved = updateBoundArrows(moved, drag.selectedSet);
        moved = syncBoundTextPositions(moved, drag.selectedSet);
        st.replaceElementsTransient(moved);
        scheduleRenderRef.current();
        return;
      }

      if (drag.kind === "resize") {
        let resized = resizeElementsFromSnapshot(
          drag.snapshot,
          drag.selectedSet,
          drag.initialBounds,
          drag.handle,
          sx - drag.startX,
          sy - drag.startY,
          { preserveAspect: e.shiftKey, fromCenter: e.altKey },
        );
        resized = updateBoundArrows(resized, drag.selectedSet);
        resized = syncBoundTextPositions(resized, drag.selectedSet);
        st.replaceElementsTransient(resized);
        scheduleRenderRef.current();
        return;
      }

      if (drag.kind === "rotate") {
        const currentAngle = Math.atan2(sy - drag.centerY, sx - drag.centerX);
        let rotated = rotateElementsFromSnapshot(
          drag.snapshot,
          drag.selectedSet,
          drag.centerX,
          drag.centerY,
          currentAngle - drag.startAngle,
          e.shiftKey,
        );
        rotated = updateBoundArrows(rotated, drag.selectedSet);
        rotated = syncBoundTextPositions(rotated, drag.selectedSet);
        st.replaceElementsTransient(rotated);
        scheduleRenderRef.current();
        return;
      }

      if (drag.kind === "create-shape") {
        let dx = sx - drag.startX;
        let dy = sy - drag.startY;
        if (e.shiftKey) {
          const size = Math.max(Math.abs(dx), Math.abs(dy));
          dx = Math.sign(dx || 1) * size;
          dy = Math.sign(dy || 1) * size;
        }
        const x = dx >= 0 ? drag.startX : drag.startX + dx;
        const y = dy >= 0 ? drag.startY : drag.startY + dy;
        const w = Math.max(4, Math.abs(dx));
        const h = Math.max(4, Math.abs(dy));
        const next = st.elements.map((el) =>
          el.id === drag.elementId ? bumpElementVersion({ ...el, x, y, width: w, height: h }) : el,
        );
        st.replaceElementsTransient(next);
        scheduleRenderRef.current();
        return;
      }

      if (drag.kind === "create-linear") {
        const target = findBindingTarget(
          drag.snapshot,
          sx,
          sy,
          new Set([drag.elementId, ...(drag.startBindingId ? [drag.startBindingId] : [])]),
          vp.zoom,
        );
        bindingCandidateIdRef.current = target?.id ?? null;

        const endPt = target ? computeEdgeAnchorPoint(target, drag.startX, drag.startY, 6) : [sx, sy];
        const dx = endPt[0]! - drag.startX;
        const dy = endPt[1]! - drag.startY;

        const next = st.elements.map((el) => {
          if (el.id !== drag.elementId || (el.type !== "arrow" && el.type !== "line")) return el;
          return bumpElementVersion({
            ...el,
            width: Math.abs(dx),
            height: Math.abs(dy),
            points: [
              [0, 0],
              [dx, dy],
            ],
            endBinding: target ? { elementId: target.id, focus: 0, gap: 6 } : null,
          });
        });
        st.replaceElementsTransient(next);
        scheduleRenderRef.current();
        return;
      }

      if (drag.kind === "create-freedraw") {
        const next = st.elements.map((el) => {
          if (el.id !== drag.elementId || el.type !== "freedraw") return el;
          const pts: Point[] = [...el.points, [sx - drag.originX, sy - drag.originY]];
          const pressures = [...el.pressures, e.pressure > 0 ? e.pressure : 0.5];
          return { ...el, points: pts, pressures, updatedAt: Date.now() };
        });
        st.replaceElementsTransient(next);
        scheduleRenderRef.current();
        return;
      }

      if (drag.kind === "edit-linear-point") {
        const next = st.elements.map((el) => {
          if (el.id !== drag.elementId || (el.type !== "arrow" && el.type !== "line")) return el;
          const pts = [...el.points];
          pts[drag.pointIndex] = [sx - el.x, sy - el.y];
          return bumpElementVersion({ ...el, points: pts });
        });
        st.replaceElementsTransient(next);
        scheduleRenderRef.current();
        return;
      }

      if (drag.kind === "erase") {
        for (const el of st.elements) {
          if (
            !el.isDeleted &&
            !el.locked &&
            (el.pageId ?? "page-1") === st.activePageId &&
            hitTestElement(el, sx, sy, vp.zoom)
          ) {
            drag.erasedIds.add(el.id);
          }
        }
        erasedPreviewRef.current = new Set(drag.erasedIds);
        scheduleRenderRef.current();
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (overlay.hasPointerCapture(e.pointerId)) {
        overlay.releasePointerCapture(e.pointerId);
      }
      const drag = dragRef.current;
      dragRef.current = { kind: "none" };
      marqueeRef.current = null;
      snapGuidesRef.current = [];
      bindingCandidateIdRef.current = null;
      erasedPreviewRef.current = new Set();
      setCursorStyle("default");

      const st = useCanvasStore.getState();

      if (drag.kind === "move" || drag.kind === "resize" || drag.kind === "rotate" || drag.kind === "edit-linear-point") {
        const changed =
          st.elements.length !== drag.snapshot.length ||
          st.elements.some((el, idx) => el !== drag.snapshot[idx]);
        if (changed) {
          st.pushHistorySnapshot(drag.snapshot);
          onSceneCommitted?.(useCanvasStore.getState().elements);
        }
      } else if (drag.kind === "create-shape") {
        const created = st.elements.find((el) => el.id === drag.elementId);
        let finalCreated = created;
        if (created && created.width < 10 && created.height < 10) {
          const defaultW = created.type === "sticky" ? 180 : created.type === "frame" ? 360 : 120;
          const defaultH = created.type === "sticky" ? 160 : created.type === "frame" ? 260 : 80;
          finalCreated = bumpElementVersion({ ...created, width: defaultW, height: defaultH });
          const next = st.elements.map((el) => (el.id === created.id ? finalCreated! : el));
          st.replaceElementsTransient(next);
        }
        st.pushHistorySnapshot(drag.snapshot);
        st.setSelectedIds([drag.elementId]);
        if (!st.toolLocked) st.setActiveTool("select");
        onSceneCommitted?.(useCanvasStore.getState().elements);
        if (finalCreated?.type === "sticky") {
          openTextEditorForElement(finalCreated);
        }
      } else if (drag.kind === "create-linear") {
        const created = st.elements.find((el) => el.id === drag.elementId) as
          | ArrowElement
          | LineElement
          | undefined;
        if (
          created &&
          created.points.length >= 2 &&
          pointToSegmentDistance(
            created.points[0]![0],
            created.points[0]![1],
            created.points[1]![0],
            created.points[1]![1],
            created.points[1]![0],
            created.points[1]![1],
          ) < 6
        ) {
          st.replaceElementsTransient(drag.snapshot);
        } else {
          st.pushHistorySnapshot(drag.snapshot);
          st.setSelectedIds([drag.elementId]);
          if (!st.toolLocked) st.setActiveTool("select");
          onSceneCommitted?.(useCanvasStore.getState().elements);
        }
      } else if (drag.kind === "create-freedraw") {
        st.pushHistorySnapshot(drag.snapshot);
        if (!st.toolLocked) st.setActiveTool("select");
        onSceneCommitted?.(useCanvasStore.getState().elements);
      } else if (drag.kind === "laser") {
        const trail = laserTrailsRef.current[drag.trailIndex];
        if (trail && trail.length > 1) {
          onLaserTrail?.(trail);
        }
      } else if (drag.kind === "erase" && drag.erasedIds.size > 0) {
        const deletedIds = new Set<string>();
        const marked = st.elements.map((el) => {
          if (el.isDeleted || el.locked) return el;
          const hitErased =
            drag.erasedIds.has(el.id) ||
            (el.type === "text" && el.containerId != null && drag.erasedIds.has(el.containerId));
          if (!hitErased) return el;
          deletedIds.add(el.id);
          return bumpElementVersion({ ...el, isDeleted: true });
        });
        if (deletedIds.size > 0) {
          const cleaned = cleanupBindingsAfterDeletion(marked, deletedIds);
          st.replaceElementsTransient(cleaned);
          st.setSelectedIds(st.selectedIds.filter((id) => !deletedIds.has(id)));
          st.pushHistorySnapshot(drag.snapshot);
          onSceneCommitted?.(cleaned);
        }
      }

      scheduleRenderRef.current();
    };

    const onDoubleClick = (e: MouseEvent) => {
      const vp = getViewportSnapshot();
      const [sx, sy] = screenToScene(e.clientX, e.clientY, vp);
      const st = useCanvasStore.getState();
      if (st.readOnly) return;

      const pageEls = st.elements.filter((el) => (el.pageId ?? "page-1") === st.activePageId);
      const hit = getElementAtPoint(pageEls, sx, sy, vp.zoom, true);
      if (hit?.locked) return;
      if (hit && ((hit.type === "arrow" && e.altKey) || hit.type === "line")) {
        linearEditIdRef.current = hit.id;
        st.setSelectedIds([hit.id]);
        scheduleRenderRef.current();
        return;
      }

      if (hit) {
        openTextEditorForElement(hit);
        return;
      }

      // Double-click blank canvas creates new standalone text element
      activateTextEditor(
        {
          elementId: null,
          containerId: null,
          x: sx,
          y: sy,
          width: 180,
          height: 36,
          fontSize: st.appState.currentItemFontSize,
          fontFamily: st.appState.currentItemFontFamily,
          textAlign: st.appState.currentItemTextAlign,
          color: st.appState.currentItemStrokeColor,
          initialValue: "",
        },
        "",
      );
    };

    const onContext = (e: MouseEvent) => {
      e.preventDefault();
      const vp = getViewportSnapshot();
      const [sx, sy] = screenToScene(e.clientX, e.clientY, vp);
      const st = useCanvasStore.getState();
      const pageEls = st.elements.filter(
        (el) => !el.isDeleted && (el.pageId ?? "page-1") === st.activePageId,
      );
      const hit = pickSelectElementAtPoint(pageEls, sx, sy, vp.zoom);
      if (hit && !st.selectedIds.includes(hit.id)) {
        if (hit.groupIds.length > 0) {
          const topGroup = hit.groupIds[hit.groupIds.length - 1]!;
          st.setSelectedIds(pageEls.filter((el) => el.groupIds.includes(topGroup)).map((el) => el.id));
        } else {
          st.setSelectedIds([hit.id]);
        }
      }
      onContextMenu?.({ x: e.clientX, y: e.clientY, sceneX: sx, sceneY: sy });
    };

    overlay.addEventListener("wheel", onWheel, { passive: false });
    overlay.addEventListener("pointerdown", onPointerDown);
    overlay.addEventListener("pointermove", onPointerMove);
    overlay.addEventListener("pointerup", onPointerUp);
    overlay.addEventListener("dblclick", onDoubleClick);
    overlay.addEventListener("contextmenu", onContext);

    return () => {
      overlay.removeEventListener("wheel", onWheel);
      overlay.removeEventListener("pointerdown", onPointerDown);
      overlay.removeEventListener("pointermove", onPointerMove);
      overlay.removeEventListener("pointerup", onPointerUp);
      overlay.removeEventListener("dblclick", onDoubleClick);
      overlay.removeEventListener("contextmenu", onContext);
    };
  }, [
    activateTextEditor,
    commitTextEditor,
    currentUserId,
    onContextMenu,
    onCursorMove,
    onDropCommentPin,
    onLaserTrail,
    onSceneCommitted,
    openTextEditorForElement,
  ]);

  const activePageVisibleCount = elements.filter(
    (el) => !el.isDeleted && (el.pageId ?? "page-1") === activePageId,
  ).length;

  const cursorChatScreenPos = cursorChatOpen
    ? sceneToScreen(lastPointerSceneRef.current[0], lastPointerSceneRef.current[1], viewport)
    : null;

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    if (readOnly) return;
    const vp = getViewportSnapshot();
    const [sx, sy] = screenToScene(e.clientX, e.clientY, vp);

    for (const file of Array.from(e.dataTransfer.files)) {
      if (file.type.startsWith("image/")) {
        await insertImageFile(file, sx, sy);
      } else if (
        file.name.endsWith(".json") ||
        file.name.endsWith(".arcdraw.json") ||
        file.name.endsWith(".unamed.json")
      ) {
        try {
          const text = await file.text();
          const parsed = JSON.parse(text) as { elements?: CanvasElement[] };
          if (Array.isArray(parsed.elements)) {
            useCanvasStore.getState().setElements(parsed.elements, true);
            onSceneCommitted?.(parsed.elements);
          }
        } catch {
          // Ignore invalid JSON drops
        }
      }
    }
  };

  // Screen coordinates for floating text editor overlay
  const editorScreenPos = textEditor ? sceneToScreen(textEditor.x, textEditor.y, viewport) : null;

  // Screen coordinates for Object-Anchored contextual selection toolbar & Mindmap '+' handles
  const activePageElements = elements.filter(
    (el) => !el.isDeleted && (el.pageId ?? "page-1") === activePageId,
  );
  const selectedElements = activePageElements.filter((el) => selectedIds.includes(el.id));
  const selectionBounds = getCommonBounds(selectedElements);
  const singleSelectedMindmap =
    selectedElements.length === 1 && selectedElements[0]?.type === "mindmap-node"
      ? (selectedElements[0] as MindmapNodeElement)
      : null;

  let selectionBarPos: { left: number; top: number } | null = null;
  if (selectionBounds && typeof window !== "undefined") {
    const [sMinX, sMinY] = sceneToScreen(selectionBounds.minX, selectionBounds.minY, viewport);
    const [sMaxX, sMaxY] = sceneToScreen(selectionBounds.maxX, selectionBounds.maxY, viewport);
    const winW = window.innerWidth;
    const winH = window.innerHeight;
    const centerX = (sMinX + sMaxX) / 2;
    const clampedX = Math.max(210, Math.min(winW - 210, centerX));
    // Float cleanly 14px ABOVE the shape; flip cleanly BELOW if near the top toolbar
    const aboveTop = sMinY - 52;
    const placeBelow = aboveTop < 78 && sMaxY + 56 < winH - 70;
    const topPos = placeBelow ? sMaxY + 14 : Math.max(78, aboveTop);
    selectionBarPos = { left: clampedX, top: topPos };
  }

  let mindmapChildPlusPos: [number, number] | null = null;
  let mindmapSiblingPlusPos: [number, number] | null = null;
  if (singleSelectedMindmap && !readOnly && !textEditor) {
    mindmapChildPlusPos = sceneToScreen(
      singleSelectedMindmap.x + singleSelectedMindmap.width,
      singleSelectedMindmap.y + singleSelectedMindmap.height / 2,
      viewport,
    );
    if (singleSelectedMindmap.parentId !== null) {
      mindmapSiblingPlusPos = sceneToScreen(
        singleSelectedMindmap.x + singleSelectedMindmap.width / 2,
        singleSelectedMindmap.y + singleSelectedMindmap.height,
        viewport,
      );
    }
  }

  return (
    <div
      className="relative h-full w-full overflow-hidden select-none"
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
    >
      <canvas ref={staticCanvasRef} className="absolute inset-0 block" />
      <canvas
        ref={overlayCanvasRef}
        data-testid="interactive-canvas"
        style={{
          cursor:
            cursorStyle !== "default"
              ? cursorStyle
              : activeTool === "hand"
                ? "grab"
                : activeTool === "select"
                  ? "default"
                  : "crosshair",
        }}
        className="absolute inset-0 block touch-none"
      />

      {textEditor && editorScreenPos && (() => {
        const isFreeText = !textEditor.containerId && !textEditor.codeBlockId && !textEditor.arrowLabelId;
        const measured = isFreeText
          ? measureTextBounds(textValue || " ", textEditor.fontSize, textEditor.fontFamily, 1.35)
          : null;
        const dynamicWidth = measured ? Math.max(textEditor.width, measured.width + 24) : textEditor.width;
        const dynamicHeight = measured ? Math.max(textEditor.height, measured.height + 10) : textEditor.height;
        const resolvedColor = resolveThemeColor(textEditor.color, theme);

        return (
          <textarea
            ref={textAreaRef}
            data-testid="canvas-text-editor"
            value={textValue}
            onChange={(e) => {
              const v = e.target.value;
              textValueRef.current = v;
              setTextValue(v);
            }}
            onBlur={() => {
              if (textEditorRef.current) commitTextEditor();
            }}
            onKeyDown={(e) => {
              if (
                e.key === "Escape" ||
                (e.key === "Enter" &&
                  (e.metaKey || e.ctrlKey || (textEditor.singleLineEnterCommit && !e.shiftKey)))
              ) {
                e.preventDefault();
                commitTextEditor();
              }
            }}
            style={{
              position: "absolute",
              left: `${editorScreenPos[0]}px`,
              top: `${editorScreenPos[1]}px`,
              width: `${Math.max(88, dynamicWidth * viewport.zoom)}px`,
              height: `${Math.max(28, dynamicHeight * viewport.zoom)}px`,
              fontSize: `${textEditor.fontSize * viewport.zoom}px`,
              fontFamily:
                textEditor.fontFamily === "hand"
                  ? '"Virgil", "Caveat", cursive'
                  : textEditor.fontFamily === "mono"
                    ? '"JetBrains Mono", monospace'
                    : '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
              textAlign: textEditor.textAlign,
              color: resolvedColor,
              lineHeight: 1.35,
            }}
            className={`z-30 resize-none rounded-md p-1 outline-none ${
              textEditor.transparent
                ? "border border-dashed border-[var(--accent)]/65 bg-transparent"
                : "border border-[var(--accent)] bg-[var(--bg-canvas)]/95 shadow-xs"
            }`}
            placeholder={
              textEditor.codeBlockId
                ? "Paste or write code..."
                : textEditor.arrowLabelId
                  ? "Arrow label..."
                  : "Type text..."
            }
          />
        );
      })()}

      {/* Ephemeral Cursor Chat / Shortcut Pill */}
      {cursorChatOpen && cursorChatScreenPos && (
        <div
          style={{
            left: `${Math.max(16, Math.min(cursorChatScreenPos[0] + 12, window.innerWidth - 260))}px`,
            top: `${Math.max(60, Math.min(cursorChatScreenPos[1] + 12, window.innerHeight - 90))}px`,
          }}
          className="fixed z-30 flex items-center gap-1.5 rounded-full border border-[var(--accent)] bg-[var(--bg-surface)] px-3 py-1 shadow-[var(--shadow-popover)]"
        >
          <span className="h-2 w-2 rounded-full bg-[var(--accent)]" />
          <input
            autoFocus
            value={cursorChatValue}
            maxLength={120}
            onChange={(e) => {
              const v = e.target.value;
              setCursorChatValue(v);
              onCursorMove?.(lastPointerSceneRef.current[0], lastPointerSceneRef.current[1], false, v);
              if (cursorChatTimerRef.current) clearTimeout(cursorChatTimerRef.current);
              cursorChatTimerRef.current = setTimeout(() => {
                setCursorChatOpen(false);
                setCursorChatValue("");
                onCursorMove?.(lastPointerSceneRef.current[0], lastPointerSceneRef.current[1], false, "");
              }, 5000);
            }}
            onBlur={() => {
              setCursorChatOpen(false);
              setCursorChatValue("");
              onCursorMove?.(lastPointerSceneRef.current[0], lastPointerSceneRef.current[1], false, "");
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape" || e.key === "Enter") {
                e.preventDefault();
                setCursorChatOpen(false);
                setCursorChatValue("");
                onCursorMove?.(lastPointerSceneRef.current[0], lastPointerSceneRef.current[1], false, "");
              }
            }}
            placeholder="Say something briefly..."
            className="w-44 bg-transparent text-xs text-[var(--text-primary)] outline-none"
          />
        </div>
      )}

      {/* Clickable Mindmap '+' Child & Sibling handles right on the canvas */}
      {singleSelectedMindmap && mindmapChildPlusPos && (
        <button
          type="button"
          data-testid="mindmap-add-child-btn"
          title="Add child branch (Tab)"
          aria-label="Add child branch"
          style={{
            left: `${mindmapChildPlusPos[0] + 10}px`,
            top: `${mindmapChildPlusPos[1] - 12}px`,
          }}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => {
            const st = useCanvasStore.getState();
            const res = addMindmapChild(st.elements, singleSelectedMindmap.id);
            if (res.newNodeId) {
              st.setElements(res.elements, true);
              st.setSelectedIds([res.newNodeId]);
              onSceneCommitted?.(res.elements);
              const created = res.elements.find((n) => n.id === res.newNodeId);
              if (created) openTextEditorForElement(created);
            }
          }}
          className="t-interactive pointer-events-auto fixed z-20 flex h-6 w-6 items-center justify-center rounded-full border border-[var(--accent)] bg-[var(--bg-surface)] text-[var(--text-accent)] shadow-sm hover:bg-[var(--accent)] hover:text-[var(--accent-foreground)]"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      )}

      {singleSelectedMindmap && mindmapSiblingPlusPos && (
        <button
          type="button"
          data-testid="mindmap-add-sibling-btn"
          title="Add sibling branch (Enter)"
          aria-label="Add sibling branch"
          style={{
            left: `${mindmapSiblingPlusPos[0] - 12}px`,
            top: `${mindmapSiblingPlusPos[1] + 10}px`,
          }}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => {
            const st = useCanvasStore.getState();
            const res = addMindmapSibling(st.elements, singleSelectedMindmap.id);
            if (res.newNodeId) {
              st.setElements(res.elements, true);
              st.setSelectedIds([res.newNodeId]);
              onSceneCommitted?.(res.elements);
              const created = res.elements.find((n) => n.id === res.newNodeId);
              if (created) openTextEditorForElement(created);
            }
          }}
          className="t-interactive pointer-events-auto fixed z-20 flex h-6 w-6 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-secondary)] shadow-sm hover:border-[var(--accent)] hover:bg-[var(--bg-active-tool)] hover:text-[var(--text-accent)]"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      )}

      {/* Object-Anchored Contextual Floating Selection Bar */}
      {!hideSelectionBar && !readOnly && !textEditor && selectedIds.length > 0 && selectionBarPos && (() => {
        const anyLocked = selectedElements.some((el) => el.locked);
        const allLocked =
          selectedElements.length > 0 && selectedElements.every((el) => el.locked);
        const primarySel = selectedElements[0];
        const selStroke = primarySel?.strokeColor ?? "#09090B";
        const selBg = primarySel?.backgroundColor ?? "transparent";
        const selWidth = primarySel?.strokeWidth ?? 2;
        const selFillStyle = primarySel?.fillStyle ?? "solid";
        const selRoughness = primarySel?.roughness ?? 1;
        const showFillControl = selectedElements.some(
          (el) => el.type !== "line" && el.type !== "arrow" && el.type !== "freedraw" && el.type !== "text",
        );

        const patchSelectionStyle = (patch: Partial<CanvasElement>) => {
          const st = useCanvasStore.getState();
          const defaultsPatch: Record<string, unknown> = {};
          if (patch.strokeColor !== undefined) defaultsPatch.currentItemStrokeColor = patch.strokeColor;
          if (patch.backgroundColor !== undefined) defaultsPatch.currentItemBackgroundColor = patch.backgroundColor;
          if (patch.strokeWidth !== undefined) defaultsPatch.currentItemStrokeWidth = patch.strokeWidth;
          if (patch.fillStyle !== undefined) defaultsPatch.currentItemFillStyle = patch.fillStyle;
          if (patch.roughness !== undefined) defaultsPatch.currentItemRoughness = patch.roughness;
          st.updateAppState(defaultsPatch);

          const selSet = new Set(st.selectedIds);
          let changed = false;
          const next = st.elements.map((el) => {
            if (el.isDeleted || el.locked) return el;
            const matches =
              selSet.has(el.id) ||
              (el.type === "text" && el.containerId != null && selSet.has(el.containerId));
            if (!matches) return el;
            changed = true;
            return bumpElementVersion({ ...el, ...patch } as CanvasElement);
          });
          if (changed) {
            st.setElements(next, true);
            onSceneCommitted?.(next);
          }
        };

        if (allLocked) {
          return (
            <div
              data-testid="selection-quick-bar"
              style={{
                left: `${selectionBarPos.left}px`,
                top: `${selectionBarPos.top}px`,
              }}
              onPointerDown={(e) => e.stopPropagation()}
              className="pointer-events-auto fixed z-20 flex h-10 -translate-x-1/2 items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/95 px-2 text-xs shadow-[var(--shadow-popover)] backdrop-blur-md"
            >
              <button
                type="button"
                data-testid="quick-unlock-btn"
                title="Unlock selection (⌘⇧L)"
                onClick={() => {
                  useCanvasStore.getState().toggleLockSelected();
                  onSceneCommitted?.(useCanvasStore.getState().elements);
                }}
                className="t-interactive inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 font-medium text-[var(--text-accent)] hover:bg-[var(--bg-active-tool)]"
              >
                <Unlock className="h-3.5 w-3.5" />
                Unlock
              </button>
              <span className="h-4 w-px bg-[var(--border-subtle)]" />
              <button
                type="button"
                title="Duplicate unlocked copy (⌘D)"
                onClick={() => {
                  useCanvasStore.getState().duplicateSelected();
                  onSceneCommitted?.(useCanvasStore.getState().elements);
                }}
                className="t-interactive inline-flex h-8 items-center gap-1 rounded-lg px-2 font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        }

        return (
          <div
            data-testid="selection-quick-bar"
            style={{
              left: `${selectionBarPos.left}px`,
              top: `${selectionBarPos.top}px`,
            }}
            onPointerDown={(e) => e.stopPropagation()}
            className="pointer-events-auto fixed z-20 flex h-10 -translate-x-1/2 items-center gap-0.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/95 px-1.5 text-xs shadow-[var(--shadow-popover)] backdrop-blur-md"
          >
            {/* Quick Stroke Color & Width */}
            <Popover>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  title="Stroke color & width"
                  data-testid="quick-stroke-trigger"
                  className="t-interactive flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[var(--bg-muted)]"
                >
                  <span
                    className="h-4 w-4 rounded-full border border-[var(--border-strong)]"
                    style={{ backgroundColor: resolveThemeColor(selStroke, theme) }}
                  />
                </button>
              </PopoverTrigger>
              <PopoverContent side="top" align="start" className="w-48 space-y-2.5 p-2.5">
                <div>
                  <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Stroke
                  </p>
                  <div className="flex items-center gap-1.5">
                    {["#09090B", "#EB9B16", "#059669", "#2563EB", "#E11D48"].map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => patchSelectionStyle({ strokeColor: hex })}
                        style={{ backgroundColor: resolveThemeColor(hex, theme) }}
                        className={`h-5.5 w-5.5 rounded-md border transition hover:scale-110 ${
                          selStroke === hex
                            ? "border-transparent ring-2 ring-[var(--accent)] ring-offset-1 ring-offset-[var(--bg-elevated)]"
                            : "border-[var(--border-strong)]"
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Width
                  </p>
                  <div className="grid grid-cols-3 gap-1">
                    {([1, 2, 4] as const).map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => patchSelectionStyle({ strokeWidth: w })}
                        className={`h-7 rounded-md border text-[10px] font-medium tabular-nums ${
                          selWidth === w
                            ? "border-[var(--accent)] bg-[var(--bg-active-tool)] text-[var(--text-accent)]"
                            : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
                        }`}
                      >
                        {w}px
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1">
                  {[
                    { label: "Clean", val: 0 },
                    { label: "Sketch", val: 1 },
                  ].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => patchSelectionStyle({ roughness: item.val })}
                      className={`h-7 rounded-md border text-[10px] font-medium ${
                        selRoughness === item.val
                          ? "border-[var(--accent)] bg-[var(--bg-active-tool)] text-[var(--text-accent)]"
                          : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </PopoverContent>
            </Popover>

            {/* Quick Background Fill */}
            {showFillControl && (
              <Popover>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    title="Fill color"
                    data-testid="quick-fill-trigger"
                    className="t-interactive flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[var(--bg-muted)]"
                  >
                    <span
                      className="h-4 w-4 rounded-md border border-[var(--border-strong)]"
                      style={
                        selBg === "transparent"
                          ? {
                              backgroundImage:
                                theme === "dark"
                                  ? "linear-gradient(45deg, rgba(255,255,255,0.2) 25%, transparent 25%, transparent 75%, rgba(255,255,255,0.2) 75%), linear-gradient(45deg, rgba(255,255,255,0.2) 25%, transparent 25%, transparent 75%, rgba(255,255,255,0.2) 75%)"
                                  : "linear-gradient(45deg, #d4d4d8 25%, transparent 25%, transparent 75%, #d4d4d8 75%), linear-gradient(45deg, #d4d4d8 25%, transparent 25%, transparent 75%, #d4d4d8 75%)",
                              backgroundSize: "6px 6px",
                              backgroundPosition: "0 0, 3px 3px",
                            }
                          : { backgroundColor: resolveThemeColor(selBg, theme) }
                      }
                    />
                  </button>
                </PopoverTrigger>
                <PopoverContent side="top" align="start" className="w-48 space-y-2.5 p-2.5">
                  <div>
                    <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Fill
                    </p>
                    <div className="flex items-center gap-1.5">
                      {["transparent", "#FEF3C7", "#ECFDF5", "#EFF6FF", "#FFE4E6"].map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => patchSelectionStyle({ backgroundColor: hex })}
                          style={
                            hex === "transparent"
                              ? {
                                  backgroundImage:
                                    theme === "dark"
                                      ? "linear-gradient(45deg, rgba(255,255,255,0.2) 25%, transparent 25%, transparent 75%, rgba(255,255,255,0.2) 75%), linear-gradient(45deg, rgba(255,255,255,0.2) 25%, transparent 25%, transparent 75%, rgba(255,255,255,0.2) 75%)"
                                      : "linear-gradient(45deg, #d4d4d8 25%, transparent 25%, transparent 75%, #d4d4d8 75%), linear-gradient(45deg, #d4d4d8 25%, transparent 25%, transparent 75%, #d4d4d8 75%)",
                                  backgroundSize: "6px 6px",
                                  backgroundPosition: "0 0, 3px 3px",
                                }
                              : { backgroundColor: resolveThemeColor(hex, theme) }
                          }
                          className={`h-5.5 w-5.5 rounded-md border transition hover:scale-110 ${
                            selBg === hex
                              ? "border-transparent ring-2 ring-[var(--accent)] ring-offset-1 ring-offset-[var(--bg-elevated)]"
                              : "border-[var(--border-strong)]"
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-1">
                    {([
                      ["solid", "Solid"],
                      ["hachure", "Hatch"],
                    ] as const).map(([fs, label]) => (
                      <button
                        key={fs}
                        type="button"
                        onClick={() => patchSelectionStyle({ fillStyle: fs })}
                        className={`h-7 rounded-md border text-[10px] font-medium ${
                          selFillStyle === fs
                            ? "border-[var(--accent)] bg-[var(--bg-active-tool)] text-[var(--text-accent)]"
                            : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </PopoverContent>
              </Popover>
            )}

            <span className="mx-0.5 h-4 w-px bg-[var(--border-subtle)]" />

            {selectedElements.length === 1 &&
              selectedElements[0] &&
              selectedElements[0].type !== "image" &&
              selectedElements[0].type !== "frame" &&
              selectedElements[0].type !== "freedraw" && (
                <button
                  type="button"
                  title="Edit Label (Enter)"
                  onClick={() => openTextEditorForElement(selectedElements[0]!)}
                  className="t-interactive inline-flex h-8 items-center gap-1 rounded-lg px-2 font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
                >
                  <TypeIcon className="h-3.5 w-3.5" />
                  Edit
                </button>
              )}
            <button
              type="button"
              title="Duplicate (⌘D)"
              onClick={() => {
                useCanvasStore.getState().duplicateSelected();
                onSceneCommitted?.(useCanvasStore.getState().elements);
              }}
              className="t-interactive inline-flex h-8 items-center gap-1 rounded-lg px-2 font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Bring to front"
              onClick={() => {
                useCanvasStore.getState().reorderSelectedZIndex("front");
                onSceneCommitted?.(useCanvasStore.getState().elements);
              }}
              className="t-interactive inline-flex h-8 items-center gap-1 rounded-lg px-2 text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
            >
              <Layers className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              data-testid="quick-lock-btn"
              title={anyLocked ? "Unlock selection (⌘⇧L)" : "Lock selection (⌘⇧L)"}
              onClick={() => {
                useCanvasStore.getState().toggleLockSelected();
                onSceneCommitted?.(useCanvasStore.getState().elements);
              }}
              className="t-interactive inline-flex h-8 items-center gap-1 rounded-lg px-2 text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
            >
              {anyLocked ? (
                <Unlock className="h-3.5 w-3.5" />
              ) : (
                <Lock className="h-3.5 w-3.5" />
              )}
            </button>
            <button
              type="button"
              data-testid="quick-delete-btn"
              title="Delete (Del)"
              onClick={() => {
                useCanvasStore.getState().deleteSelected();
                onSceneCommitted?.(useCanvasStore.getState().elements);
              }}
              className="t-interactive inline-flex h-8 items-center rounded-lg px-2 text-red-500 hover:bg-red-500/10"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })()}

      {/* Calm studio empty-canvas hint pointing cleanly toward Left Vertical Drafting Rail */}
      {activePageVisibleCount === 0 && !textEditor && (
        <div
          data-testid="empty-canvas-hints"
          className="pointer-events-none fixed inset-0 z-10 overflow-hidden select-none"
        >
          <div className="absolute left-1/2 top-[46%] flex -translate-x-1/2 -translate-y-1/2 items-start gap-3.5 text-[var(--text-muted)]">
            <svg
              viewBox="0 0 36 20"
              fill="none"
              className="mt-0.5 h-4 w-8 shrink-0 text-[var(--text-muted)] opacity-75"
              aria-hidden="true"
            >
              <path
                d="M34 10H4m0 0 5-5m-5 5 5 5"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <div>
              <p className="text-sm font-medium tracking-[-0.015em] text-[var(--text-primary)]">
                Pick a tool on the rail or press{" "}
                <kbd className="mx-0.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--text-secondary)]">
                  R
                </kbd>{" "}
                <kbd className="mx-0.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--text-secondary)]">
                  A
                </kbd>{" "}
                <kbd className="mx-0.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--text-secondary)]">
                  S
                </kbd>{" "}
                <kbd className="mx-0.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--text-secondary)]">
                  M
                </kbd>
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Double-click anywhere to write · Hold{" "}
                <kbd className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1 py-0.2 font-mono text-[10px]">
                  Space
                </kbd>{" "}
                + drag to pan · Press{" "}
                <kbd className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1 py-0.2 font-mono text-[10px]">
                  /
                </kbd>{" "}
                for cursor chat
              </p>
              {onOpenTour && (
                <button
                  type="button"
                  onClick={onOpenTour}
                  className="pointer-events-auto mt-3.5 inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 px-3 py-1 text-[11px] font-medium text-[var(--text-secondary)] shadow-2xs transition hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                >
                  Quick Interactive Tour
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (file) await insertImageFile(file);
          e.target.value = "";
        }}
      />
    </div>
  );
}
