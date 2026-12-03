"use client";

import React from "react";
import { cn } from "@/lib/utils";

/**
 * Shared frosted studio window plate matching the Hero canvas window chrome
 * so every landing section stays visually cohesive in Light and Dark mode.
 */
export function StudioWindowPlate({
  theme,
  title,
  headerRight,
  testId,
  className,
  innerClassName,
  children,
}: {
  theme: "light" | "dark";
  title?: React.ReactNode;
  headerRight?: React.ReactNode;
  testId?: string;
  className?: string;
  innerClassName?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      data-testid={testId}
      className={cn(
        "flex h-full flex-col overflow-hidden rounded-3xl border p-3 shadow-[var(--shadow-island)] backdrop-blur-md sm:p-5",
        theme === "dark"
          ? "border-[var(--border-subtle)] bg-[radial-gradient(ellipse_at_top,#17171b_0%,#09090b_70%)]"
          : "border-zinc-200/90 bg-[radial-gradient(ellipse_85%_60%_at_50%_0%,rgba(235,155,22,0.08)_0%,rgba(255,255,255,0.94)_62%,#FFFFFF_100%)]",
        className,
      )}
    >
      <div
        className={cn(
          "flex flex-1 flex-col overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[0_20px_48px_-14px_rgba(9,9,11,0.16)] dark:shadow-[0_20px_48px_-14px_rgba(0,0,0,0.82)]",
          innerClassName,
        )}
      >
        {(title !== undefined || headerRight !== undefined) && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5" aria-hidden="true">
                <span className="h-2.5 w-2.5 rounded-full bg-[#FF5F57] ring-1 ring-black/10" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#FEBC2E] ring-1 ring-black/10" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#28C840] ring-1 ring-black/10" />
              </div>
              {title && (
                <span className="text-xs font-semibold tracking-tight text-[var(--text-primary)]">
                  {title}
                </span>
              )}
            </div>
            {headerRight}
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
