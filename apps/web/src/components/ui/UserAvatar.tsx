"use client";

import React from "react";
import { harmonizeAvatarColor } from "@unamed/shared";
import { cn } from "@/lib/utils";

export function UserAvatar({
  name,
  color,
  size = "sm",
  className,
}: {
  name: string;
  color?: string | null;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}) {
  const bg = harmonizeAvatarColor(color);
  const initial = (name.trim()[0] ?? "A").toUpperCase();
  const sizeClass =
    size === "xs"
      ? "h-6 w-6 text-[10px]"
      : size === "sm"
        ? "h-7 w-7 text-[11px]"
        : size === "md"
          ? "h-9 w-9 text-xs"
          : "h-11 w-11 text-sm";

  return (
    <span
      style={{ backgroundColor: bg }}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ring-1 ring-black/10 dark:ring-white/15",
        sizeClass,
        className,
      )}
    >
      {initial}
    </span>
  );
}
