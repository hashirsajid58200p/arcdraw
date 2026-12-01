import type { Point, ViewportState } from "@unamed/shared";

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

export const MIN_ZOOM = 0.05;
export const MAX_ZOOM = 16;

export function clampZoom(zoom: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}

export function screenToScene(
  screenX: number,
  screenY: number,
  viewport: ViewportState,
): Point {
  return [
    screenX / viewport.zoom - viewport.scrollX,
    screenY / viewport.zoom - viewport.scrollY,
  ];
}

export function sceneToScreen(
  sceneX: number,
  sceneY: number,
  viewport: ViewportState,
): Point {
  return [
    (sceneX + viewport.scrollX) * viewport.zoom,
    (sceneY + viewport.scrollY) * viewport.zoom,
  ];
}

/**
 * Computes the next viewport state when zooming around a screen-space anchor point
 * (e.g. cursor position on wheel or pinch center) so the world point under the
 * cursor stays stationary.
 */
export function zoomAtPoint(
  viewport: ViewportState,
  screenX: number,
  screenY: number,
  nextZoomRaw: number,
): ViewportState {
  const nextZoom = clampZoom(nextZoomRaw);
  const [sceneX, sceneY] = screenToScene(screenX, screenY, viewport);
  return {
    zoom: nextZoom,
    scrollX: screenX / nextZoom - sceneX,
    scrollY: screenY / nextZoom - sceneY,
  };
}

export function panViewport(
  viewport: ViewportState,
  dxScreen: number,
  dyScreen: number,
): ViewportState {
  return {
    ...viewport,
    scrollX: viewport.scrollX + dxScreen / viewport.zoom,
    scrollY: viewport.scrollY + dyScreen / viewport.zoom,
  };
}

export function zoomToFitBounds(
  bounds: Bounds,
  viewportWidth: number,
  viewportHeight: number,
  padding = 64,
): ViewportState {
  const safeW = Math.max(1, bounds.width);
  const safeH = Math.max(1, bounds.height);
  const availW = Math.max(100, viewportWidth - padding * 2);
  const availH = Math.max(100, viewportHeight - padding * 2);
  const zoom = clampZoom(Math.min(availW / safeW, availH / safeH, 1.5));
  const centerX = bounds.minX + safeW / 2;
  const centerY = bounds.minY + safeH / 2;

  return {
    zoom,
    scrollX: viewportWidth / (2 * zoom) - centerX,
    scrollY: viewportHeight / (2 * zoom) - centerY,
  };
}

export function getVisibleSceneBounds(
  viewport: ViewportState,
  canvasWidth: number,
  canvasHeight: number,
  margin = 120,
): Bounds {
  const [minX, minY] = screenToScene(-margin, -margin, viewport);
  const [maxX, maxY] = screenToScene(canvasWidth + margin, canvasHeight + margin, viewport);
  return {
    minX,
    minY,
    maxX,
    maxY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

export function setupHiDPICanvas(
  canvas: HTMLCanvasElement,
  cssWidth: number,
  cssHeight: number,
): { dpr: number; width: number; height: number } {
  const dpr = typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 3) : 1;
  const pixelWidth = Math.max(1, Math.floor(cssWidth * dpr));
  const pixelHeight = Math.max(1, Math.floor(cssHeight * dpr));

  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }
  canvas.style.width = `${cssWidth}px`;
  canvas.style.height = `${cssHeight}px`;
  return { dpr, width: cssWidth, height: cssHeight };
}

export function renderGrid(
  ctx: CanvasRenderingContext2D,
  viewport: ViewportState,
  cssWidth: number,
  cssHeight: number,
  gridSize: number,
  theme: "light" | "dark",
) {
  if (gridSize <= 0) return;
  const step = gridSize * viewport.zoom;
  if (step < 8) return;

  const offsetX = ((viewport.scrollX * viewport.zoom) % step + step) % step;
  const offsetY = ((viewport.scrollY * viewport.zoom) % step + step) % step;

  ctx.save();
  ctx.fillStyle = theme === "dark" ? "rgba(255, 255, 255, 0.08)" : "rgba(9, 9, 11, 0.14)";

  const dotRadius = Math.max(0.85, Math.min(1.4, viewport.zoom * 0.9));
  for (let x = offsetX; x < cssWidth; x += step) {
    for (let y = offsetY; y < cssHeight; y += step) {
      ctx.fillRect(x - dotRadius * 0.5, y - dotRadius * 0.5, dotRadius, dotRadius);
    }
  }
  ctx.restore();
}
