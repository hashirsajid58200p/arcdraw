"use client";

import React, { useEffect, useRef } from "react";

/**
 * Selective React Bits-inspired interactive dot matrix background
 * strictly scoped to the Landing Page hero (never mounted inside the canvas editor).
 */
export function InteractiveDotGrid({ theme }: { theme: "light" | "dark" }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let rafId = 0;
    const mouse = { x: -9999, y: -9999 };

    const draw = () => {
      const parent = canvas.parentElement;
      const w = parent ? parent.clientWidth : window.innerWidth;
      const h = parent ? parent.clientHeight : 540;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const gap = 26;
      const baseColor = theme === "dark" ? "rgba(255,255,255,0.09)" : "rgba(9,9,11,0.09)";
      const activeColor = theme === "dark" ? "rgba(59,130,246,0.55)" : "rgba(37,99,235,0.45)";

      for (let x = gap / 2; x < w; x += gap) {
        for (let y = gap / 2; y < h; y += gap) {
          const dist = prefersReduced ? 9999 : Math.hypot(x - mouse.x, y - mouse.y);
          const near = dist < 130;
          ctx.fillStyle = near ? activeColor : baseColor;
          const r = near ? 1.7 : 1.05;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    const schedule = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(draw);
    };

    const onMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouse.x = e.clientX - rect.left;
      mouse.y = e.clientY - rect.top;
      schedule();
    };

    const onLeave = () => {
      mouse.x = -9999;
      mouse.y = -9999;
      schedule();
    };

    draw();
    window.addEventListener("resize", schedule);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseleave", onLeave);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseleave", onLeave);
    };
  }, [theme]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
