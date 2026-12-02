"use client";

import React, { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/**
 * Marching Squares lookup table: pairs of edge indices (0=top, 1=right, 2=bottom, 3=left)
 * for each 4-bit cell mask (bit0=tl, bit1=tr, bit2=br, bit3=bl).
 */
const MS_SEGMENTS: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  [],
  [[3, 0]],
  [[0, 1]],
  [[3, 1]],
  [[1, 2]],
  [[3, 0], [1, 2]],
  [[0, 2]],
  [[3, 2]],
  [[2, 3]],
  [[0, 2]],
  [[0, 1], [2, 3]],
  [[1, 2]],
  [[1, 3]],
  [[0, 1]],
  [[0, 3]],
  [],
];

/** Quintic C2-continuous Hermite fade curve (eliminates derivative kinks on lattice edges). */
function fade(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

/** Deterministic unit gradient angle per integer lattice corner. */
function gradDot(ix: number, iy: number, dx: number, dy: number): number {
  const h = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
  const angle = (h - Math.floor(h)) * Math.PI * 2;
  return Math.cos(angle) * dx + Math.sin(angle) * dy;
}

/** Smooth C2 2D Perlin gradient noise. */
function perlin2(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fade(fx);
  const v = fade(fy);

  const n00 = gradDot(ix, iy, fx, fy);
  const n10 = gradDot(ix + 1, iy, fx - 1, fy);
  const n01 = gradDot(ix, iy + 1, fx, fy - 1);
  const n11 = gradDot(ix + 1, iy + 1, fx - 1, fy - 1);

  const nx0 = n00 + (n10 - n00) * u;
  const nx1 = n01 + (n11 - n01) * u;
  return nx0 + (nx1 - nx0) * v;
}

function sampleElevation(x: number, y: number, t: number): number {
  const nx = x * 0.0022 + t * 0.13;
  const ny = y * 0.0024 - t * 0.09;
  const base = perlin2(nx, ny);
  const detail = perlin2(nx * 1.9 + 5.2 - t * 0.08, ny * 1.9 + 2.7);
  return 0.5 + base * 0.44 + detail * 0.10;
}

function interpEdge(vA: number, vB: number, level: number): number {
  const diff = vB - vA;
  if (Math.abs(diff) < 1e-5) return 0.5;
  const t = (level - vA) / diff;
  return t < 0 ? 0 : t > 1 ? 1 : t;
}

/**
 * Interactive smooth moving contour-wave hero backdrop (inspired by React Bits Topography:
 * https://reactbits.dev/backgrounds/topography).
 * Renders high-visibility C2 Perlin Moving Waves with smooth Marching Squares interpolation
 * on pure #000000 Dark / #FFFFFF Light surfaces + warm amber index contours.
 */
export function TopographyBackdrop({
  theme,
  className,
}: {
  theme: "light" | "dark";
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const parent = canvas.parentElement;
    if (!parent) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

    let width = 0;
    let height = 0;
    let cols = 0;
    let rows = 0;
    let field = new Float32Array(0);
    const cellSize = 10;

    const pointer = { x: -9999, y: -9999, tx: -9999, ty: -9999, active: 0 };

    const resize = () => {
      const rect = parent.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      cols = Math.ceil(width / cellSize) + 2;
      rows = Math.ceil(height / cellSize) + 2;
      field = new Float32Array(cols * rows);
    };

    resize();

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const nx = e.clientX - rect.left;
      const ny = e.clientY - rect.top;
      pointer.tx = nx;
      pointer.ty = ny;
      if (nx >= 0 && ny >= 0 && nx <= width && ny <= height) {
        pointer.active = 1;
        if (pointer.x < -5000) {
          pointer.x = nx;
          pointer.y = ny;
        }
      } else {
        pointer.active = 0;
      }
    };

    const onLeave = () => {
      pointer.active = 0;
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    parent.addEventListener("pointerleave", onLeave);
    window.addEventListener("resize", resize);

    let rafId = 0;
    let inView = true;
    let time = 0;
    let lastTs = performance.now();

    const isDark = theme === "dark";
    const bgHex = isDark ? "#000000" : "#FFFFFF";
    const minorColor = isDark ? "rgba(255, 255, 255, 0.24)" : "rgba(9, 9, 11, 0.22)";
    const majorInkColor = isDark ? "rgba(255, 255, 255, 0.36)" : "rgba(9, 9, 11, 0.34)";
    const indexColor = isDark ? "rgba(245, 166, 35, 0.48)" : "rgba(217, 119, 6, 0.44)";
    const levels = [0.24, 0.30, 0.36, 0.42, 0.48, 0.54, 0.60, 0.66, 0.72, 0.78];

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      if (!reducedMotion) {
        time += dt * 0.08;
      }

      if (pointer.active > 0) {
        pointer.x += (pointer.tx - pointer.x) * 0.12;
        pointer.y += (pointer.ty - pointer.y) * 0.12;
      }

      const pointerRadius = 220;
      const pointerRadiusSq = pointerRadius * pointerRadius;

      for (let r = 0; r < rows; r++) {
        const py = r * cellSize;
        const rowOffset = r * cols;
        for (let c = 0; c < cols; c++) {
          const px = c * cellSize;
          let val = sampleElevation(px, py, time);

          if (pointer.active > 0) {
            const dx = px - pointer.x;
            const dy = py - pointer.y;
            const distSq = dx * dx + dy * dy;
            if (distSq < pointerRadiusSq) {
              const norm = 1 - Math.sqrt(distSq) / pointerRadius;
              val += norm * norm * 0.09;
            }
          }

          field[rowOffset + c] = val;
        }
      }

      ctx.fillStyle = bgHex;
      ctx.fillRect(0, 0, width, height);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      for (let li = 0; li < levels.length; li++) {
        const level = levels[li]!;
        const isAmberIndex = li === 2 || li === 5 || li === 8;
        const isMajorInk = li === 4;

        ctx.beginPath();
        ctx.strokeStyle = isAmberIndex ? indexColor : isMajorInk ? majorInkColor : minorColor;
        ctx.lineWidth = isAmberIndex || isMajorInk ? 1.45 : 1.05;

        for (let r = 0; r < rows - 1; r++) {
          const y0 = r * cellSize;
          const y1 = y0 + cellSize;
          const row0 = r * cols;
          const row1 = (r + 1) * cols;

          for (let c = 0; c < cols - 1; c++) {
            const tl = field[row0 + c] ?? 0;
            const tr = field[row0 + c + 1] ?? 0;
            const br = field[row1 + c + 1] ?? 0;
            const bl = field[row1 + c] ?? 0;

            let mask = 0;
            if (tl >= level) mask |= 1;
            if (tr >= level) mask |= 2;
            if (br >= level) mask |= 4;
            if (bl >= level) mask |= 8;

            const segs = MS_SEGMENTS[mask];
            if (!segs || segs.length === 0) continue;

            const x0 = c * cellSize;
            const x1 = x0 + cellSize;

            for (const seg of segs) {
              const [e1, e2] = seg;
              let ax = 0;
              let ay = 0;
              let bx = 0;
              let by = 0;

              if (e1 === 0) {
                ax = x0 + cellSize * interpEdge(tl, tr, level);
                ay = y0;
              } else if (e1 === 1) {
                ax = x1;
                ay = y0 + cellSize * interpEdge(tr, br, level);
              } else if (e1 === 2) {
                ax = x0 + cellSize * interpEdge(bl, br, level);
                ay = y1;
              } else {
                ax = x0;
                ay = y0 + cellSize * interpEdge(tl, bl, level);
              }

              if (e2 === 0) {
                bx = x0 + cellSize * interpEdge(tl, tr, level);
                by = y0;
              } else if (e2 === 1) {
                bx = x1;
                by = y0 + cellSize * interpEdge(tr, br, level);
              } else if (e2 === 2) {
                bx = x0 + cellSize * interpEdge(bl, br, level);
                by = y1;
              } else {
                bx = x0;
                by = y0 + cellSize * interpEdge(tl, bl, level);
              }

              ctx.moveTo(ax, ay);
              ctx.lineTo(bx, by);
            }
          }
        }

        ctx.stroke();
      }
    };

    const tick = (now: number) => {
      if (inView) {
        renderFrame(now);
      }
      if (!reducedMotion) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const observer =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            ([entry]) => {
              inView = entry?.isIntersecting ?? true;
            },
            { threshold: 0.05 },
          )
        : null;
    observer?.observe(parent);

    renderFrame(performance.now());
    if (!reducedMotion) {
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      observer?.disconnect();
      window.removeEventListener("pointermove", onMove);
      parent.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("resize", resize);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [theme]);

  return (
    <canvas
      ref={canvasRef}
      data-testid="hero-topography-backdrop"
      aria-hidden="true"
      className={cn("pointer-events-none absolute inset-0 block h-full w-full", className)}
    />
  );
}
