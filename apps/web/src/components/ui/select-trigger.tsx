"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SelectTriggerButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  controlSize?: "sm" | "default";
}

export const SelectTriggerButton = React.forwardRef<HTMLButtonElement, SelectTriggerButtonProps>(
  ({ className, controlSize = "sm", children, ...props }, ref) => {
    return (
      <button
        ref={ref}
        type="button"
        className={cn(
          "t-interactive inline-flex items-center justify-between gap-2 whitespace-nowrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]",
          controlSize === "sm" ? "h-8 px-2.5 text-xs" : "h-9 px-3 text-sm",
          className,
        )}
        {...props}
      >
        <span className="truncate">{children}</span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
      </button>
    );
  },
);
SelectTriggerButton.displayName = "SelectTriggerButton";
