"use client";

import React, { useEffect } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Unified floating side panel / drawer for non-blocking studio tools (AI, Version History, Stencil Library).
 * Guarantees Escape dismissal, consistent rounded-2xl elevated surfaces, and header rhythm.
 */
export function StudioSidePanel({
  open,
  onClose,
  side = "right",
  title,
  subtitle,
  icon,
  headerActions,
  testId,
  className,
  bodyClassName,
  children,
}: {
  open: boolean;
  onClose: () => void;
  side?: "left" | "right";
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  headerActions?: React.ReactNode;
  testId?: string;
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <aside
      role="dialog"
      aria-modal="false"
      data-testid={testId}
      className={cn(
        "t-dropdown is-open pointer-events-auto absolute top-16 z-30 flex max-h-[calc(100vh-148px)] w-80 max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-popover)]",
        side === "left" ? "left-4" : "right-4",
        className,
      )}
    >
      <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          {icon && <div className="shrink-0">{icon}</div>}
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold leading-tight text-[var(--text-primary)]">
              {title}
            </h2>
            {subtitle && (
              <p className="truncate text-[10px] leading-tight text-[var(--text-muted)]">
                {subtitle}
              </p>
            )}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {headerActions}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="t-interactive flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className={cn("scrollbar-thin flex-1 overflow-y-auto p-4", bodyClassName)}>
        {children}
      </div>
    </aside>
  );
}
