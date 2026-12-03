"use client";

import React, { useEffect, useState } from "react";

export interface CursorWaypoint {
  xPct: number;
  yPct: number;
  pressed?: boolean;
}

/**
 * Matches Arcdraw's real canvas collaborator pointer arrow + colored badge pill
 * so animated cursor demos look identical across Hero and lower sections.
 */
export function AnimatedStudioCursor({
  name,
  color,
  waypoints,
  intervalMs = 1900,
  paused = false,
  className = "",
}: {
  name: string;
  color: string;
  waypoints: readonly CursorWaypoint[];
  intervalMs?: number;
  paused?: boolean;
  className?: string;
}) {
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    if (paused || waypoints.length <= 1) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setStepIndex((i) => (i + 1) % waypoints.length);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [paused, waypoints.length, intervalMs]);

  const active = waypoints[stepIndex % Math.max(1, waypoints.length)] ?? {
    xPct: 50,
    yPct: 50,
    pressed: false,
  };

  return (
    <div
      aria-hidden="true"
      style={{
        left: `${active.xPct}%`,
        top: `${active.yPct}%`,
      }}
      className={`pointer-events-none absolute z-20 -translate-x-0.5 -translate-y-0.5 transition-all duration-700 ease-out ${className}`}
    >
      {active.pressed && !paused && (
        <span
          style={{ borderColor: color }}
          className="absolute -left-2 -top-2 h-6 w-6 animate-ping rounded-full border opacity-45"
        />
      )}
      <svg
        width="16"
        height="18"
        viewBox="0 0 16 20"
        fill="none"
        className="drop-shadow-[0_2px_4px_rgba(0,0,0,0.28)]"
      >
        <path
          d="M0 0L14 10L7 12L4 18L0 0Z"
          fill={color}
          stroke="#FFFFFF"
          strokeWidth="1.15"
          strokeLinejoin="round"
        />
      </svg>
      <span
        style={{ backgroundColor: color }}
        className="ml-2.5 -mt-0.5 inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold text-white shadow-sm whitespace-nowrap"
      >
        {name}
      </span>
    </div>
  );
}
