"use client";

import React from "react";
import { harmonizeAvatarColor } from "@unamed/shared";
import { cn } from "@/lib/utils";

export function UserAvatar({
  name,
  color,
  avatarUrl,
  size = "sm",
  className,
}: {
  name: string;
  color?: string | null;
  avatarUrl?: string | null;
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
          : "h-12 w-12 text-sm";

  if (avatarUrl) {
    return (
      <span
        style={{ backgroundColor: bg }}
        className={cn(
          "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full ring-1 ring-black/15 dark:ring-white/20",
          sizeClass,
          className,
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={avatarUrl}
          alt={name || "Avatar"}
          className="h-full w-full translate-y-[8%] scale-[1.1] object-cover object-bottom"
        />
      </span>
    );
  }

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
