import type {
  CanvasElement,
  CollaboratorPresence,
  CursorPayload,
  FrameElement,
  MindmapNodeElement,
  ViewportState,
} from "@unamed/shared";
import { getCommonBounds, getElementBounds, getElementRawBounds, isBoundsIntersecting } from "./bounds";
import { getQuickConnectorDots } from "./hitTest";
import { getVisibleSceneBounds, renderGrid, type Bounds } from "./viewport";
import { drawBasicShape } from "./shapes/drawBasicShapes";
import { drawLinearElement } from "./shapes/drawLinear";
import { drawFreedraw } from "./shapes/drawFreedraw";
import { drawTextElement } from "./shapes/drawText";
import { drawStickyNote } from "./shapes/drawSticky";
import { drawFrameElement } from "./shapes/drawFrame";
import { drawImageElement } from "./shapes/drawImage";
import { drawMindmapEdge, drawMindmapNode } from "./shapes/drawMindmap";
import { drawCodeBlock } from "./shapes/drawCodeBlock";
import { traceRoundedRect } from "./shapes/common";

export interface SnapGuide {
  orientation: "vertical" | "horizontal";
  position: number;
  start: number;
  end: number;
}

export interface LaserTrailPoint {
  x: number;
  y: number;
  ts: number;
}

export interface StaticRenderOptions {
  viewport: ViewportState;
  cssWidth: number;
  cssHeight: number;
  dpr: number;
  theme: "light" | "dark";
  gridEnabled: boolean;
  gridSize: number;
  editingElementId?: string | null;
  hoveredElementId?: string | null;
  selectedIds?: string[];
  erasedPreviewIds?: Set<string>;
  onImageReady?: () => void;
}

export interface OverlayRenderOptions {
  viewport: ViewportState;
  cssWidth: number;
  cssHeight: number;
  dpr: number;
  theme: "light" | "dark";
  selectedIds: string[];
  hoveredId?: string | null;
  bindingCandidateId?: string | null;
  marqueeBounds?: Bounds | null;
  snapGuides?: SnapGuide[];
  laserTrails?: LaserTrailPoint[][];
  collaborators?: CollaboratorPresence[];
  cursors?: Record<string, CursorPayload>;
  localClientId?: string | null;
}

function renderSingleElement(
  ctx: CanvasRenderingContext2D,
  el: CanvasElement,
  options: StaticRenderOptions,
) {
  const raw = getElementRawBounds(el);
  const cx = (raw.minX + raw.maxX) / 2;
  const cy = (raw.minY + raw.maxY) / 2;
  const isErasing = options.erasedPreviewIds?.has(el.id) ?? false;

  ctx.save();
  ctx.globalAlpha = Math.max(0.05, Math.min(1, (el.opacity / 100) * (isErasing ? 0.35 : 1)));

  if (el.angle) {
    ctx.translate(cx, cy);
    ctx.rotate(el.angle);
    ctx.translate(-cx, -cy);
  }

  // Linear & freedraw points are stored relative to (el.x, el.y)
  ctx.translate(el.x, el.y);

  switch (el.type) {
    case "rectangle":
    case "ellipse":
    case "diamond":
      drawBasicShape(ctx, el, options.theme);
      break;
    case "line":
    case "arrow":
      drawLinearElement(ctx, el, options.theme);
      break;
    case "freedraw":
      drawFreedraw(ctx, el, options.theme);
      break;
    case "text":
      if (options.editingElementId !== el.id) {
        drawTextElement(ctx, el, options.theme);
      }
      break;
    case "sticky":
      drawStickyNote(ctx, el, options.theme, {
        hideText: options.editingElementId === el.id,
        showVotePill:
          options.hoveredElementId === el.id ||
          (options.selectedIds?.includes(el.id) ?? false),
      });
      break;
    case "frame":
      drawFrameElement(ctx, el, options.theme);
      break;
    case "image":
      drawImageElement(ctx, el, options.theme, options.onImageReady);
      break;
    case "mindmap-node":
      drawMindmapNode(ctx, el, options.theme, {
        hideText: options.editingElementId === el.id,
      });
      break;
    case "code-block":
      drawCodeBlock(ctx, el, options.theme);
      break;
    case "embed": {
      const w = Math.abs(el.width);
      const h = Math.abs(el.height);
      traceRoundedRect(ctx, 0, 0, w, h, 8);
      ctx.fillStyle = options.theme === "dark" ? "#000000" : "#FFFFFF";
      ctx.fill();
      ctx.strokeStyle = options.theme === "dark" ? "#52525B" : "#D4D4D8";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = options.theme === "dark" ? "#FAFAFA" : "#09090B";
      ctx.font = '500 13px "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(el.title || el.url, w / 2, h / 2);
      break;
    }
  }

  ctx.restore();
}

export function renderStaticScene(
  ctx: CanvasRenderingContext2D,
  elements: CanvasElement[],
  options: StaticRenderOptions,
): { renderedCount: number; culledCount: number } {
  const { viewport, cssWidth, cssHeight, dpr, theme } = options;

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = theme === "dark" ? "#000000" : "#FFFFFF";
  ctx.fillRect(0, 0, cssWidth, cssHeight);

  if (options.gridEnabled) {
    renderGrid(ctx, viewport, cssWidth, cssHeight, options.gridSize, theme);
  }

  // Apply infinite canvas world transform
  ctx.scale(viewport.zoom, viewport.zoom);
  ctx.translate(viewport.scrollX, viewport.scrollY);

  const visibleBounds = getVisibleSceneBounds(viewport, cssWidth, cssHeight, 120);
  const frameMap = new Map<string, FrameElement>();
  const nodeMap = new Map<string, MindmapNodeElement>();

  for (const el of elements) {
    if (el.isDeleted) continue;
    if (el.type === "frame") frameMap.set(el.id, el);
    if (el.type === "mindmap-node") nodeMap.set(el.id, el);
  }

  // Draw mindmap connector edges underneath nodes
  for (const node of nodeMap.values()) {
    if (!node.parentId) continue;
    const parent = nodeMap.get(node.parentId);
    if (!parent || parent.collapsed) continue;
    drawMindmapEdge(ctx, parent, node, theme);
  }

  let renderedCount = 0;
  let culledCount = 0;

  for (const el of elements) {
    if (el.isDeleted) continue;
    if (el.type === "mindmap-node" && el.parentId) {
      const parent = nodeMap.get(el.parentId);
      if (parent?.collapsed) continue;
    }

    const bounds = getElementBounds(el);
    if (!isBoundsIntersecting(bounds, visibleBounds)) {
      culledCount += 1;
      continue;
    }

    renderedCount += 1;

    if (el.frameId) {
      const frame = frameMap.get(el.frameId);
      if (frame && frame.clipChildren) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(frame.x, frame.y, frame.width, frame.height);
        ctx.clip();
        renderSingleElement(ctx, el, options);
        ctx.restore();
        continue;
      }
    }

    renderSingleElement(ctx, el, options);
  }

  ctx.restore();
  return { renderedCount, culledCount };
}

export function renderInteractiveOverlay(
  ctx: CanvasRenderingContext2D,
  elements: CanvasElement[],
  options: OverlayRenderOptions,
) {
  const { viewport, cssWidth, cssHeight, dpr, theme } = options;
  const accent = theme === "dark" ? "#F5A623" : "#EB9B16";
  const handleFill = theme === "dark" ? "#141418" : "#FFFFFF";

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssWidth, cssHeight);

  ctx.scale(viewport.zoom, viewport.zoom);
  ctx.translate(viewport.scrollX, viewport.scrollY);

  const selectedSet = new Set(options.selectedIds);
  const selectedElements = elements.filter((el) => !el.isDeleted && selectedSet.has(el.id));

  // Hover highlight
  if (options.hoveredId && !selectedSet.has(options.hoveredId)) {
    const hovered = elements.find((el) => el.id === options.hoveredId && !el.isDeleted);
    if (hovered) {
      const b = getElementBounds(hovered);
      ctx.save();
      ctx.strokeStyle = accent;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 1.5 / viewport.zoom;
      ctx.strokeRect(b.minX - 2, b.minY - 2, b.width + 4, b.height + 4);
      ctx.restore();
    }
  }

  // Arrow binding candidate target highlight
  if (options.bindingCandidateId) {
    const target = elements.find((el) => el.id === options.bindingCandidateId && !el.isDeleted);
    if (target) {
      const b = getElementBounds(target);
      ctx.save();
      ctx.strokeStyle = "#16A34A";
      ctx.fillStyle = "rgba(22, 163, 74, 0.08)";
      ctx.lineWidth = 2 / viewport.zoom;
      ctx.fillRect(b.minX - 4, b.minY - 4, b.width + 8, b.height + 8);
      ctx.strokeRect(b.minX - 4, b.minY - 4, b.width + 8, b.height + 8);
      ctx.restore();
    }
  }

  // Selection bounding box + 8 resize handles + rotation handle
  const common = getCommonBounds(selectedElements);
  if (common) {
    const allLocked = selectedElements.every((el) => el.locked);
    const pad = 4 / viewport.zoom;
    const single = selectedElements.length === 1 ? selectedElements[0]! : null;
    const raw = single ? getElementRawBounds(single) : common;
    const cx = (raw.minX + raw.maxX) / 2;
    const cy = (raw.minY + raw.maxY) / 2;

    ctx.save();
    if (single?.angle) {
      ctx.translate(cx, cy);
      ctx.rotate(single.angle);
      ctx.translate(-cx, -cy);
    }

    const bx = raw.minX - pad;
    const by = raw.minY - pad;
    const bw = raw.width + pad * 2;
    const bh = raw.height + pad * 2;

    if (allLocked) {
      // Muted dashed outline + compact padlock indicator for locked selection
      ctx.strokeStyle = options.theme === "dark" ? "#A1A1AA" : "#71717A";
      ctx.lineWidth = 1.5 / viewport.zoom;
      ctx.setLineDash([5 / viewport.zoom, 4 / viewport.zoom]);
      ctx.strokeRect(bx, by, bw, bh);
      ctx.setLineDash([]);

      const badgeSize = 14 / viewport.zoom;
      const lx = bx + bw - badgeSize / 2;
      const ly = by - badgeSize / 2;
      ctx.fillStyle = options.theme === "dark" ? "#18181B" : "#FFFFFF";
      ctx.fillRect(lx, ly, badgeSize, badgeSize);
      ctx.strokeRect(lx, ly, badgeSize, badgeSize);
      // Mini padlock body & shackle
      const padW = 7 / viewport.zoom;
      const padH = 5.5 / viewport.zoom;
      const px = lx + (badgeSize - padW) / 2;
      const py = ly + badgeSize / 2 - 0.5 / viewport.zoom;
      ctx.fillStyle = options.theme === "dark" ? "#FAFAFA" : "#18181B";
      ctx.fillRect(px, py, padW, padH);
      ctx.beginPath();
      ctx.arc(lx + badgeSize / 2, py, 2.3 / viewport.zoom, Math.PI, 0);
      ctx.strokeStyle = options.theme === "dark" ? "#FAFAFA" : "#18181B";
      ctx.lineWidth = 1.3 / viewport.zoom;
      ctx.stroke();
    } else {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.5 / viewport.zoom;
      ctx.strokeRect(bx, by, bw, bh);

      // 8 resize handles
      const handleSize = 8 / viewport.zoom;
      const half = handleSize / 2;
      const handles: [number, number][] = [
        [bx, by],
        [bx + bw / 2, by],
        [bx + bw, by],
        [bx + bw, by + bh / 2],
        [bx + bw, by + bh],
        [bx + bw / 2, by + bh],
        [bx, by + bh],
        [bx, by + bh / 2],
      ];

      for (const [hx, hy] of handles) {
        ctx.fillStyle = handleFill;
        ctx.fillRect(hx - half, hy - half, handleSize, handleSize);
        ctx.strokeRect(hx - half, hy - half, handleSize, handleSize);
      }

      // Rotation stem & handle
      const rotOffset = 22 / viewport.zoom;
      ctx.beginPath();
      ctx.moveTo(bx + bw / 2, by);
      ctx.lineTo(bx + bw / 2, by - rotOffset);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(bx + bw / 2, by - rotOffset, 4.5 / viewport.zoom, 0, Math.PI * 2);
      ctx.fillStyle = handleFill;
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();

    // Quick-connector arrow pull handles around a single connectable shape
    if (single && !allLocked) {
      const dots = getQuickConnectorDots(single, viewport.zoom);
      if (dots.length > 0) {
        ctx.save();
        for (const dot of dots) {
          ctx.beginPath();
          ctx.arc(dot.x, dot.y, 4.5 / viewport.zoom, 0, Math.PI * 2);
          ctx.fillStyle = accent;
          ctx.globalAlpha = 0.85;
          ctx.fill();
          ctx.lineWidth = 1.5 / viewport.zoom;
          ctx.strokeStyle = handleFill;
          ctx.globalAlpha = 1;
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  // Rubber-band marquee selection box
  if (options.marqueeBounds) {
    const m = options.marqueeBounds;
    ctx.save();
    ctx.fillStyle = "rgba(235, 155, 22, 0.1)";
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.25 / viewport.zoom;
    ctx.fillRect(m.minX, m.minY, m.width, m.height);
    ctx.strokeRect(m.minX, m.minY, m.width, m.height);
    ctx.restore();
  }

  // Smart alignment snap guides
  if (options.snapGuides && options.snapGuides.length > 0) {
    ctx.save();
    ctx.strokeStyle = "#E11D48";
    ctx.lineWidth = 1 / viewport.zoom;
    ctx.setLineDash([4 / viewport.zoom, 4 / viewport.zoom]);
    for (const guide of options.snapGuides) {
      ctx.beginPath();
      if (guide.orientation === "vertical") {
        ctx.moveTo(guide.position, guide.start);
        ctx.lineTo(guide.position, guide.end);
      } else {
        ctx.moveTo(guide.start, guide.position);
        ctx.lineTo(guide.end, guide.position);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  // Laser pointer ephemeral fading trails
  if (options.laserTrails && options.laserTrails.length > 0) {
    const now = Date.now();
    for (const trail of options.laserTrails) {
      if (trail.length < 2) continue;
      for (let i = 1; i < trail.length; i += 1) {
        const p0 = trail[i - 1]!;
        const p1 = trail[i]!;
        const age = now - p1.ts;
        const alpha = Math.max(0, 1 - age / 950);
        if (alpha <= 0) continue;

        ctx.save();
        ctx.strokeStyle = "#EF4444";
        ctx.globalAlpha = alpha;
        ctx.lineWidth = (5 * alpha) / viewport.zoom;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // Remote collaborator selection outlines & live cursors
  if (options.collaborators && options.cursors) {
    for (const collab of options.collaborators) {
      if (collab.clientId === options.localClientId) continue;

      for (const selId of collab.selectedElementIds) {
        const target = elements.find((el) => el.id === selId && !el.isDeleted);
        if (!target) continue;
        const b = getElementBounds(target);
        ctx.save();
        ctx.strokeStyle = collab.color;
        ctx.lineWidth = 1.5 / viewport.zoom;
        ctx.setLineDash([4 / viewport.zoom, 3 / viewport.zoom]);
        ctx.strokeRect(b.minX - 3, b.minY - 3, b.width + 6, b.height + 6);
        ctx.restore();
      }

      const cursor = options.cursors[collab.clientId];
      if (!cursor) continue;

      ctx.save();
      ctx.translate(cursor.x, cursor.y);
      ctx.scale(1 / viewport.zoom, 1 / viewport.zoom);

      // Spatial WebRTC voice speaking ring around live cursor
      if (collab.isSpeaking) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(4, 5, 16, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(16, 185, 129, 0.18)";
        ctx.fill();
        ctx.strokeStyle = "#10B981";
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      }

      // Crisp pointer arrow
      ctx.fillStyle = collab.color;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(14, 10);
      ctx.lineTo(7, 12);
      ctx.lineTo(4, 18);
      ctx.closePath();
      ctx.fill();

      // Name badge pill (+ unique @username + compact live voice indicator when in huddle)
      const cursorLabel =
        collab.username && !collab.name.toLowerCase().includes(collab.username.toLowerCase())
          ? `${collab.name} · @${collab.username}`
          : collab.username
            ? `@${collab.username}`
            : collab.name;
      ctx.font = '600 11px "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif';
      const extraBadgeW = collab.inVoice ? 16 : 0;
      const labelW = ctx.measureText(cursorLabel).width + 12 + extraBadgeW;
      traceRoundedRect(ctx, 12, 12, labelW, 20, 6);
      ctx.fillStyle = collab.color;
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.textBaseline = "middle";
      ctx.fillText(cursorLabel, 18, 22);

      if (collab.inVoice) {
        const bx = 12 + labelW - 13;
        ctx.fillStyle = collab.isSpeaking ? "#A7F3D0" : "rgba(255,255,255,0.75)";
        ctx.fillRect(bx, collab.isSpeaking ? 19 : 21, 2, collab.isSpeaking ? 6 : 2);
        ctx.fillRect(bx + 3, collab.isSpeaking ? 16 : 20, 2, collab.isSpeaking ? 12 : 4);
        ctx.fillRect(bx + 6, collab.isSpeaking ? 18 : 21, 2, collab.isSpeaking ? 8 : 2);
      }

      if (cursor.cursorChat && cursor.cursorChat.trim().length > 0) {
        const chatText = cursor.cursorChat.trim();
        ctx.font = '500 12px "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif';
        const chatW = Math.min(220, ctx.measureText(chatText).width + 18);
        traceRoundedRect(ctx, 12, 36, chatW, 26, 12);
        ctx.fillStyle = theme === "dark" ? "#000000" : "#FFFFFF";
        ctx.fill();
        ctx.strokeStyle = collab.color;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = theme === "dark" ? "#FAFAFA" : "#09090B";
        ctx.fillText(chatText, 21, 49, chatW - 18);
      }

      ctx.restore();
    }
  }

  ctx.restore();
}
