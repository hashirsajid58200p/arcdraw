"use client";

import React, { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

const VERT_SRC = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const FRAG_SRC = `
precision highp float;
varying vec2 v_uv;
uniform float u_time;
uniform vec2 u_res;
uniform vec2 u_pointer;
uniform float u_dark;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

void main() {
  vec2 aspect = vec2(u_res.x / max(u_res.y, 1.0), 1.0);
  vec2 p = (v_uv - 0.5) * aspect;

  // Rotate frame cleanly like React Bits Beams architectural ribbons (-24deg)
  float ang = -0.42;
  float ca = cos(ang);
  float sa = sin(ang);
  vec2 rp = mat2(ca, -sa, sa, ca) * p;

  float beamFreq = 11.5;
  float laneCoord = rp.x * beamFreq;
  float laneId = floor(laneCoord);
  float laneF = fract(laneCoord);

  // Per-ribbon flowing wave & bevel ridge geometry
  float flow = noise(vec2(laneId * 0.73, rp.y * 1.45 - u_time * 0.24));
  float ripple = sin(rp.y * 3.1 - u_time * 0.55 + laneId * 0.9) * 0.5 + 0.5;
  float centerDist = abs(laneF - 0.5) * 2.0;

  // Sharp beveled slat surface normal & directional specular highlight
  float ridge = smoothstep(0.95, 0.08, centerDist);
  float bevelEdge = smoothstep(0.18, 0.0, abs(laneF - 0.14)) * 0.65;
  float lightSweep = smoothstep(0.15, 0.95, flow * 0.65 + ripple * 0.35);

  // Subtle cursor steering glow across the nearest beams
  vec2 ptr = (u_pointer - 0.5) * aspect;
  float ptrDist = length(p - ptr);
  float ptrBoost = smoothstep(0.65, 0.0, ptrDist) * 0.45;

  float specular = pow(ridge, 2.2) * (0.28 + lightSweep * 0.72 + ptrBoost) + bevelEdge * (0.3 + lightSweep * 0.7);

  // Soft vertical vignette so beams fade smoothly into header & bottom section seam
  float edgeFade = smoothstep(0.0, 0.14, v_uv.y) * smoothstep(1.0, 0.80, v_uv.y);
  float sideFade = smoothstep(0.0, 0.08, v_uv.x) * smoothstep(1.0, 0.92, v_uv.x);
  // Keep strong beam presence while gently easing right behind center copy
  float textHalo = smoothstep(0.06, 0.48, length((v_uv - vec2(0.5, 0.24)) * vec2(1.1, 1.4)));
  float mask = edgeFade * sideFade * (0.55 + 0.45 * textHalo);

  if (u_dark > 0.5) {
    vec3 baseCol = vec3(0.0);
    vec3 beamBody = vec3(0.14, 0.145, 0.16) * ridge * (0.45 + lightSweep * 0.55);
    vec3 silverSpec = vec3(0.94, 0.96, 1.0) * (specular * 0.48);
    vec3 amberRim = vec3(0.96, 0.64, 0.12) * (pow(specular, 2.0) * (0.12 + ptrBoost * 0.28));
    vec3 col = baseCol + (beamBody + silverSpec + amberRim) * mask;
    gl_FragColor = vec4(col, 1.0);
  } else {
    vec3 baseCol = vec3(1.0);
    // Crisp, clearly visible neutral slate architectural slats on pure #FFFFFF
    float shadowFactor = clamp(((1.0 - ridge) * 0.65 + bevelEdge * 0.28) * (0.65 + lightSweep * 0.35), 0.0, 1.0);
    vec3 coolInkShadow = vec3(0.80, 0.82, 0.86);
    vec3 warmGold = vec3(0.85, 0.48, 0.04);
    vec3 col = mix(baseCol, coolInkShadow, shadowFactor * mask);
    col = mix(col, warmGold, pow(bevelEdge, 1.5) * (0.08 + lightSweep * 0.12) * mask);
    gl_FragColor = vec4(col, 1.0);
  }
}
`;

function compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
  const s = gl.createShader(type);
  if (!s) return null;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    gl.deleteShader(s);
    return null;
  }
  return s;
}

/**
 * Architectural 3D specular ribbon-beams hero backdrop inspired by React Bits Beams
 * (https://reactbits.dev/backgrounds/beams).
 * Uses a lightweight WebGL GLSL shader (with automatic 2D canvas fallback) tuned for pure
 * #000000 Obsidian Dark and #FFFFFF Light surfaces + warm amber rim highlights.
 */
export function BeamsBackdrop({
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

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

    let width = 1;
    let height = 1;
    const pointer = { x: 0.5, y: 0.25, tx: 0.5, ty: 0.25 };

    const updateSize = () => {
      const rect = parent.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };

    updateSize();

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = 1 - (e.clientY - rect.top) / rect.height;
      if (nx >= 0 && nx <= 1 && ny >= 0 && ny <= 1) {
        pointer.tx = nx;
        pointer.ty = ny;
      }
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("resize", updateSize);

    let rafId = 0;
    let inView = true;
    let startTs = performance.now();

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

    const gl = canvas.getContext("webgl", {
      alpha: false,
      antialias: true,
      powerPreference: "high-performance",
    });

    if (gl) {
      const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
      const prog = vs && fs ? gl.createProgram() : null;

      if (prog && vs && fs) {
        gl.attachShader(prog, vs);
        gl.attachShader(prog, fs);
        gl.linkProgram(prog);
      }

      if (prog && gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        const buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(
          gl.ARRAY_BUFFER,
          new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
          gl.STATIC_DRAW,
        );

        const posLoc = gl.getAttribLocation(prog, "a_pos");
        const uTime = gl.getUniformLocation(prog, "u_time");
        const uRes = gl.getUniformLocation(prog, "u_res");
        const uPtr = gl.getUniformLocation(prog, "u_pointer");
        const uDark = gl.getUniformLocation(prog, "u_dark");

        const renderGL = (now: number) => {
          pointer.x += (pointer.tx - pointer.x) * 0.08;
          pointer.y += (pointer.ty - pointer.y) * 0.08;

          gl.viewport(0, 0, canvas.width, canvas.height);
          gl.useProgram(prog);
          gl.enableVertexAttribArray(posLoc);
          gl.bindBuffer(gl.ARRAY_BUFFER, buf);
          gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

          gl.uniform1f(uTime, reducedMotion ? 1.2 : (now - startTs) / 1000);
          gl.uniform2f(uRes, canvas.width, canvas.height);
          gl.uniform2f(uPtr, pointer.x, pointer.y);
          gl.uniform1f(uDark, theme === "dark" ? 1 : 0);
          gl.drawArrays(gl.TRIANGLES, 0, 6);
        };

        const tick = (now: number) => {
          if (inView) renderGL(now);
          if (!reducedMotion) rafId = requestAnimationFrame(tick);
        };

        renderGL(startTs);
        if (!reducedMotion) rafId = requestAnimationFrame(tick);

        return () => {
          observer?.disconnect();
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("resize", updateSize);
          if (rafId) cancelAnimationFrame(rafId);
          gl.deleteBuffer(buf);
          gl.deleteProgram(prog);
          if (vs) gl.deleteShader(vs);
          if (fs) gl.deleteShader(fs);
        };
      }
    }

    // Crisp 2D canvas fallback if WebGL is unavailable
    const ctx = canvas.getContext("2d");
    if (ctx) {
      const renderFallback = (now: number) => {
        const dpr = canvas.width / Math.max(1, width);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const isDark = theme === "dark";
        ctx.fillStyle = isDark ? "#000000" : "#FFFFFF";
        ctx.fillRect(0, 0, width, height);

        const t = reducedMotion ? 0 : (now - startTs) / 1000;
        const count = 14;
        ctx.save();
        ctx.translate(width * 0.5, height * 0.5);
        ctx.rotate(-0.42);
        const span = Math.hypot(width, height);
        const step = span / count;

        for (let i = 0; i < count; i++) {
          const x = -span * 0.5 + i * step;
          const shimmer = 0.5 + 0.5 * Math.sin(t * 0.7 + i * 0.8);
          const grad = ctx.createLinearGradient(x, 0, x + step, 0);
          if (isDark) {
            grad.addColorStop(0, "rgba(255,255,255,0)");
            grad.addColorStop(0.18, `rgba(245,166,35,${0.12 + shimmer * 0.14})`);
            grad.addColorStop(0.5, `rgba(255,255,255,${0.09 + shimmer * 0.10})`);
            grad.addColorStop(1, "rgba(255,255,255,0)");
          } else {
            grad.addColorStop(0, "rgba(9,9,11,0)");
            grad.addColorStop(0.18, `rgba(217,119,6,${0.11 + shimmer * 0.10})`);
            grad.addColorStop(0.5, `rgba(9,9,11,${0.08 + shimmer * 0.08})`);
            grad.addColorStop(1, "rgba(9,9,11,0)");
          }
          ctx.fillStyle = grad;
          ctx.fillRect(x, -span * 0.6, step * 0.92, span * 1.2);
        }
        ctx.restore();
      };

      const tick = (now: number) => {
        if (inView) renderFallback(now);
        if (!reducedMotion) rafId = requestAnimationFrame(tick);
      };

      renderFallback(startTs);
      if (!reducedMotion) rafId = requestAnimationFrame(tick);
    }

    return () => {
      observer?.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("resize", updateSize);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [theme]);

  return (
    <canvas
      ref={canvasRef}
      data-testid="hero-beams-backdrop"
      aria-hidden="true"
      className={cn("pointer-events-none absolute inset-0 block h-full w-full", className)}
    />
  );
}
