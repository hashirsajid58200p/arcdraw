import type { CanvasElement, Point } from "@unamed/shared";
import { getElementRawBounds, rotatePoint } from "../bounds";
import type { Bounds } from "../viewport";

export type TransformHandleType =
  | "nw"
  | "n"
  | "ne"
  | "e"
  | "se"
  | "s"
  | "sw"
  | "w"
  | "rotation";

export function pointToSegmentDistance(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function shouldHitInside(el: CanvasElement): boolean {
  if (
    el.type === "sticky" ||
    el.type === "text" ||
    el.type === "image" ||
    el.type === "mindmap-node" ||
    el.type === "code-block" ||
    el.type === "embed"
  ) {
    return true;
  }
  if (el.type === "rectangle" || el.type === "ellipse" || el.type === "diamond") {
    return (
      (el.backgroundColor !== "transparent" && el.backgroundColor !== "") ||
      (el.boundElements?.some((b) => b.type === "text") ?? false)
    );
  }
  return false;
}

export function hitTestElement(
  el: CanvasElement,
  sceneX: number,
  sceneY: number,
  zoom = 1,
  overrideShouldTestInside = false,
): boolean {
  if (el.isDeleted) return false;
  const threshold = Math.max(6 / zoom, el.strokeWidth / 2 + 4 / zoom);
  const raw = getElementRawBounds(el);
  const cx = (raw.minX + raw.maxX) / 2;
  const cy = (raw.minY + raw.maxY) / 2;

  const [lx, ly] = el.angle ? rotatePoint(sceneX, sceneY, cx, cy, -el.angle) : [sceneX, sceneY];

  if (el.type === "line" || el.type === "arrow" || el.type === "freedraw") {
    if (el.points.length === 1) {
      const p = el.points[0]!;
      return Math.hypot(lx - (el.x + p[0]), ly - (el.y + p[1])) <= threshold;
    }
    for (let i = 1; i < el.points.length; i += 1) {
      const a = el.points[i - 1]!;
      const b = el.points[i]!;
      const dist = pointToSegmentDistance(
        lx,
        ly,
        el.x + a[0],
        el.y + a[1],
        el.x + b[0],
        el.y + b[1],
      );
      if (dist <= threshold) return true;
    }
    return false;
  }

  if (el.type === "frame") {
    // Frame hits on header pill or perimeter border
    const inHeader =
      lx >= raw.minX &&
      lx <= raw.minX + 160 &&
      ly >= raw.minY - 28 &&
      ly <= raw.minY;
    if (inHeader) return true;
    const nearLeft = Math.abs(lx - raw.minX) <= threshold && ly >= raw.minY && ly <= raw.maxY;
    const nearRight = Math.abs(lx - raw.maxX) <= threshold && ly >= raw.minY && ly <= raw.maxY;
    const nearTop = Math.abs(ly - raw.minY) <= threshold && lx >= raw.minX && lx <= raw.maxX;
    const nearBottom = Math.abs(ly - raw.maxY) <= threshold && lx >= raw.minX && lx <= raw.maxX;
    return nearLeft || nearRight || nearTop || nearBottom;
  }

  if (el.type === "ellipse") {
    const rx = Math.max(1, raw.width / 2);
    const ry = Math.max(1, raw.height / 2);
    const nx = (lx - cx) / rx;
    const ny = (ly - cy) / ry;
    const norm = Math.sqrt(nx * nx + ny * ny);
    if (overrideShouldTestInside || shouldHitInside(el)) {
      return norm <= 1 + threshold / Math.min(rx, ry);
    }
    const avgR = (rx + ry) / 2;
    return Math.abs(norm - 1) * avgR <= threshold;
  }

  if (el.type === "diamond") {
    const rx = Math.max(1, raw.width / 2);
    const ry = Math.max(1, raw.height / 2);
    const norm = Math.abs(lx - cx) / rx + Math.abs(ly - cy) / ry;
    if (overrideShouldTestInside || shouldHitInside(el)) {
      return norm <= 1 + threshold / Math.min(rx, ry);
    }
    const pts: Point[] = [
      [cx, raw.minY],
      [raw.maxX, cy],
      [cx, raw.maxY],
      [raw.minX, cy],
    ];
    for (let i = 0; i < 4; i += 1) {
      const p0 = pts[i]!;
      const p1 = pts[(i + 1) % 4]!;
      if (pointToSegmentDistance(lx, ly, p0[0], p0[1], p1[0], p1[1]) <= threshold) {
        return true;
      }
    }
    return false;
  }

  // Rectanguloids (rectangle, sticky, text, image, mindmap-node, embed)
  if (overrideShouldTestInside || shouldHitInside(el)) {
    return (
      lx >= raw.minX - threshold &&
      lx <= raw.maxX + threshold &&
      ly >= raw.minY - threshold &&
      ly <= raw.maxY + threshold
    );
  }

  // Hollow rectangle: hit along 4 edges
  const onH = lx >= raw.minX - threshold && lx <= raw.maxX + threshold;
  const onV = ly >= raw.minY - threshold && ly <= raw.maxY + threshold;
  return (
    (onH && (Math.abs(ly - raw.minY) <= threshold || Math.abs(ly - raw.maxY) <= threshold)) ||
    (onV && (Math.abs(lx - raw.minX) <= threshold || Math.abs(lx - raw.maxX) <= threshold))
  );
}

export function getElementAtPoint(
  elements: CanvasElement[],
  sceneX: number,
  sceneY: number,
  zoom = 1,
  overrideShouldTestInside = false,
): CanvasElement | null {
  for (let i = elements.length - 1; i >= 0; i -= 1) {
    const el = elements[i]!;
    if (el.isDeleted) continue;
    // If text is bound inside a container, clicking it selects the parent container first
    if (el.type === "text" && el.containerId) continue;
    if (hitTestElement(el, sceneX, sceneY, zoom, overrideShouldTestInside)) {
      return el;
    }
  }
  return null;
}

export function getElementsInMarquee(
  elements: CanvasElement[],
  marquee: Bounds,
): CanvasElement[] {
  return elements.filter((el) => {
    if (el.isDeleted) return false;
    if (el.type === "text" && el.containerId) return false;
    const b = getElementRawBounds(el);
    return (
      b.minX <= marquee.maxX &&
      b.maxX >= marquee.minX &&
      b.minY <= marquee.maxY &&
      b.maxY >= marquee.minY
    );
  });
}

export function hitTestTransformHandle(
  bounds: Bounds,
  angle: number,
  sceneX: number,
  sceneY: number,
  zoom: number,
): TransformHandleType | null {
  const cx = (bounds.minX + bounds.maxX) / 2;
  const cy = (bounds.minY + bounds.maxY) / 2;
  const [lx, ly] = angle ? rotatePoint(sceneX, sceneY, cx, cy, -angle) : [sceneX, sceneY];

  const pad = 4 / zoom;
  const hitRadius = 9 / zoom;
  const bx = bounds.minX - pad;
  const by = bounds.minY - pad;
  const bw = bounds.width + pad * 2;
  const bh = bounds.height + pad * 2;
  const rotOffset = 22 / zoom;

  if (Math.hypot(lx - (bx + bw / 2), ly - (by - rotOffset)) <= hitRadius) {
    return "rotation";
  }

  const handleMap: Array<[TransformHandleType, number, number]> = [
    ["nw", bx, by],
    ["n", bx + bw / 2, by],
    ["ne", bx + bw, by],
    ["e", bx + bw, by + bh / 2],
    ["se", bx + bw, by + bh],
    ["s", bx + bw / 2, by + bh],
    ["sw", bx, by + bh],
    ["w", bx, by + bh / 2],
  ];

  for (const [type, hx, hy] of handleMap) {
    if (Math.abs(lx - hx) <= hitRadius && Math.abs(ly - hy) <= hitRadius) {
      return type;
    }
  }

  return null;
}

/** Map transform handle type to intuitive CSS resize/grab cursor. */
export function getTransformHandleCursor(handle: TransformHandleType, angle = 0): string {
  if (handle === "rotation") return "grab";
  const order: TransformHandleType[] = ["n", "ne", "e", "se", "s", "sw", "w", "nw"];
  const idx = order.indexOf(handle);
  if (idx === -1) return "default";
  const stepShift = Math.round(angle / (Math.PI / 4));
  const rotatedIdx = (((idx + stepShift) % 8) + 8) % 8;
  const rotatedHandle = order[rotatedIdx]!;
  if (rotatedHandle === "n" || rotatedHandle === "s") return "ns-resize";
  if (rotatedHandle === "e" || rotatedHandle === "w") return "ew-resize";
  if (rotatedHandle === "ne" || rotatedHandle === "sw") return "nesw-resize";
  return "nwse-resize";
}

/**
 * Two-pass selection hit test: checks top-down perimeter/filled shapes first so nested items inside
 * hollow containers remain selectable, then falls back to hollow-interior hits so unfilled boxes can
 * still be clicked and dragged anywhere inside.
 */
export function pickSelectElementAtPoint(
  elements: CanvasElement[],
  sceneX: number,
  sceneY: number,
  zoom = 1,
): CanvasElement | null {
  return (
    getElementAtPoint(elements, sceneX, sceneY, zoom, false) ??
    getElementAtPoint(elements, sceneX, sceneY, zoom, true)
  );
}

export interface QuickConnectorDot {
  side: "n" | "e" | "s" | "w";
  x: number;
  y: number;
}

const CONNECTABLE_TYPES = new Set<CanvasElement["type"]>([
  "rectangle",
  "ellipse",
  "diamond",
  "sticky",
  "mindmap-node",
]);

/** Returns 4 directional connector pull anchors placed just outside a single connectable shape. */
export function getQuickConnectorDots(el: CanvasElement, zoom: number): QuickConnectorDot[] {
  if (el.isDeleted || el.locked || !CONNECTABLE_TYPES.has(el.type)) return [];
  const raw = getElementRawBounds(el);
  const cx = (raw.minX + raw.maxX) / 2;
  const cy = (raw.minY + raw.maxY) / 2;
  const offset = 18 / zoom;

  const base: QuickConnectorDot[] = [
    { side: "n", x: cx, y: raw.minY - offset },
    { side: "e", x: raw.maxX + offset, y: cy },
    { side: "s", x: cx, y: raw.maxY + offset },
    { side: "w", x: raw.minX - offset, y: cy },
  ];

  if (!el.angle) return base;
  return base.map((dot) => {
    const [rx, ry] = rotatePoint(dot.x, dot.y, cx, cy, el.angle);
    return { ...dot, x: rx, y: ry };
  });
}

export function hitTestQuickConnector(
  el: CanvasElement,
  sceneX: number,
  sceneY: number,
  zoom: number,
): QuickConnectorDot | null {
  const dots = getQuickConnectorDots(el, zoom);
  const threshold = 9 / zoom;
  for (const dot of dots) {
    if (Math.hypot(sceneX - dot.x, sceneY - dot.y) <= threshold) {
      return dot;
    }
  }
  return null;
}
