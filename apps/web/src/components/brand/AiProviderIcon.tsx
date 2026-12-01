"use client";

import React from "react";
import { cn } from "@/lib/utils";

export type AiProviderKind = "arcdraw" | "auto" | "openai" | "anthropic" | "gemini";

/**
 * Brand-owned Arcdraw AI geometric node mark (default) plus authentic provider emblems
 * for multi-provider switching inside AI settings/drawer (zero glitter sparkles).
 */
export function AiProviderIcon({
  provider = "arcdraw",
  className,
}: {
  provider?: AiProviderKind;
  className?: string;
}) {
  if (provider === "openai") {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={cn("h-4 w-4", className)}
      >
        <path d="M12 2.5a4.5 4.5 0 0 1 3.9 2.25l3.6 6.24a4.5 4.5 0 0 1-1.65 6.14l-3.9 2.25A4.5 4.5 0 0 1 8.1 19.2l-3.6-6.24a4.5 4.5 0 0 1 1.65-6.14L10.05 4.6A4.5 4.5 0 0 1 12 2.5Z" />
        <circle cx="12" cy="12" r="2.75" />
      </svg>
    );
  }

  if (provider === "anthropic") {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
        className={cn("h-4 w-4", className)}
      >
        <path d="M14.3 4h2.5L22 20h-2.6l-1.1-3.4H14l-1.1 3.4h-2.5L14.3 4Zm.2 10.3h3l-1.5-4.7-1.5 4.7ZM7.5 4H10l4.8 16h-2.5l-1-3.4H6.2L5.1 20H2.6L7.5 4Zm-.6 10.3h3.6L8.7 8.4l-1.8 5.9Z" />
      </svg>
    );
  }

  if (provider === "gemini") {
    return (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={cn("h-4 w-4", className)}>
        <defs>
          <linearGradient id="arcdraw-gemini-grad" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#4285F4" />
            <stop offset="55%" stopColor="#8B5CF6" />
            <stop offset="100%" stopColor="#EB9B16" />
          </linearGradient>
        </defs>
        <path
          d="M12 2C12.4 7.3 16.7 11.6 22 12C16.7 12.4 12.4 16.7 12 22C11.6 16.7 7.3 12.4 2 12C7.3 11.6 11.6 7.3 12 2Z"
          fill="url(#arcdraw-gemini-grad)"
        />
      </svg>
    );
  }

  // Arcdraw AI native emblem: architectural 3-node circuit diamond in Marigold Amber
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={cn("h-4 w-4", className)}>
      <path
        d="M12 4.5 5.5 16.5M12 4.5l6.5 12M7.5 16.5h9"
        stroke="#EB9B16"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="4.5" r="2.2" fill="#EB9B16" />
      <circle cx="5.5" cy="16.5" r="2.2" fill="#0D9488" />
      <circle cx="18.5" cy="16.5" r="2.2" fill="#EB9B16" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" opacity="0.85" />
    </svg>
  );
}
