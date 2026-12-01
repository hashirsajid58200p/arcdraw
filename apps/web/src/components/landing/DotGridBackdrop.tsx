"use client";

import React, { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/**
 * Calibrated infinite-canvas micro-dot backdrop inspired by React Bits Dot Grid
 * (https://reactbits.dev/backgrounds/dot-grid).
 * Renders crisp 1.25px drafting dots on pure #000000 / #FFFFFF with subtle pointer
 * proximity tint + spring nudge — zero blurry gradients, zero heavy box grids.
 */
export function DotGridBackdrop({
  theme,
  spacing = 26,
  className,
}: {
  theme: "light" | "dark";
  spacing?: number;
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
    const pointer = { x: -9999, y: -9999, tx: -9999, ty: -9999, inside: false };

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
    };

    resize();

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const nx = e.clientX - rect.left;
      const ny = e.clientY - rect.top;
      pointer.tx = nx;
      pointer.ty = ny;
      pointer.inside = nx >= 0 && ny >= 0 && nx <= width && ny <= height;
      if (pointer.x < -5000) {
        pointer.x = nx;
        pointer.y = ny;
      }
    };

    const onLeave = () => {
      pointer.inside = false;
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    parent.addEventListener("pointerleave", onLeave);
    window.addEventListener("resize", resize);

    let rafId = 0;
    let inView = true;
    const isDark = theme === "dark";
    const bgHex = isDark ? "#000000" : "#FFFFFF";
    const baseDot = isDark ? "rgba(255, 255, 255, 0.14)" : "rgba(9, 9, 11, 0.14)";
    const activeDot = isDark ? "#F5A623" : "#D97706";

    const draw = () => {
      ctx.fillStyle = bgHex;
      ctx.fillRect(0, 0, width, height);

      const startX = (width % spacing) * 0.5;
      const startY = (height % spacing) * 0.5;
      const cxMid = width * 0.5;
      const cyMid = height * 0.25;
      const maxDist = Math.max(width, height) * 0.62;
      const influenceRadius = 150;

      for (let gx = startX; gx < width; gx += spacing) {
        for (let gy = startY; gy < height; gy += spacing) {
          // Soft periphery fade so dots stay whisper-quiet behind Hero edges
          const edgeDist = Math.hypot(gx - cxMid, gy - cyMid);
          const edgeAlpha = Math.max(0.08, 1 - Math.pow(edgeDist / maxDist, 1.8));
          if (edgeAlpha <= 0.08) continue;

          let dxDot = 0;
          let dyDot = 0;
          let radius = 1.1;
          let proximity = 0;

          if (!reducedMotion && pointer.inside) {
            const dx = gx - pointer.x;
            const dy = gy - pointer.y;
            const d = Math.hypot(dx, dy);
            if (d < influenceRadius && d > 0.1) {
              const force = Math.pow(1 - d / influenceRadius, 2);
              proximity = force;
              dxDot = (dx / d) * force * 6;
              dyDot = (dy / d) * force * 6;
              radius = 1.1 + force * 1.3;
            }
          }

          ctx.save();
          if (proximity > 0.08) {
            ctx.globalAlpha = Math.min(0.95, edgeAlpha * (0.35 + proximity * 0.65));
            ctx.fillStyle = activeDot;
          } else {
            ctx.globalAlpha = edgeAlpha;
            ctx.fillStyle = baseDot;
          }
          ctx.beginPath();
          ctx.arc(gx + dxDot, gy + dyDot, radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    };

    const tick = () => {
      if (!inView) {
        rafId = 0;
        return;
      }

      pointer.x += (pointer.tx - pointer.x) * 0.18;
      pointer.y += (pointer.ty - pointer.y) * 0.18;

      draw();

      if (!reducedMotion) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const observer =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              const visible = entries[0]?.isIntersecting ?? true;
              inView = visible;
              if (visible && !reducedMotion && rafId === 0) {
                rafId = requestAnimationFrame(tick);
              } else if (!visible && rafId !== 0) {
                cancelAnimationFrame(rafId);
                rafId = 0;
              }
            },
            { threshold: 0.02 },
          )
        : null;

    observer?.observe(parent);
    rafId = requestAnimationFrame(tick);

    return () => {
      observer?.disconnect();
      cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onMove);
      parent.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("resize", resize);
    };
  }, [theme, spacing]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={cn("pointer-events-none absolute inset-0 h-full w-full", className)}
    />
  );
}
