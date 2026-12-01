"use client";

import * as React from "react";
import {
  DropdownMenu as DropdownMenuPrimitive,
  DropdownMenuContent as AnimateDropdownMenuContent,
  DropdownMenuItem as AnimateDropdownMenuItem,
  DropdownMenuLabel as AnimateDropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuSeparator as AnimateDropdownMenuSeparator,
  DropdownMenuTrigger,
  type DropdownMenuContentProps,
  type DropdownMenuItemProps,
  type DropdownMenuLabelProps,
  type DropdownMenuProps,
  type DropdownMenuSeparatorProps,
} from "@animate-ui/react/primitives/radix-ui/dropdown-menu";
import { cn } from "@/lib/utils";

function DropdownMenu(props: DropdownMenuProps) {
  return <DropdownMenuPrimitive.Root {...props} />;
}

function DropdownMenuContent({
  className,
  sideOffset = 6,
  ...props
}: DropdownMenuContentProps) {
  return (
    <DropdownMenuPortal>
      <AnimateDropdownMenuContent
        sideOffset={sideOffset}
        className={cn(
          "z-50 min-w-[160px] overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1 text-[var(--text-primary)] shadow-[var(--shadow-popover)]",
          className,
        )}
        {...props}
      />
    </DropdownMenuPortal>
  );
}

function DropdownMenuItem({ className, ...props }: DropdownMenuItemProps) {
  return (
    <AnimateDropdownMenuItem
      className={cn(
        "t-interactive relative flex h-8 cursor-pointer select-none items-center gap-2 rounded-lg px-2.5 text-xs font-medium outline-none hover:bg-[var(--bg-muted)] focus:bg-[var(--bg-muted)]",
        className,
      )}
      {...props}
    />
  );
}

function DropdownMenuLabel({ className, ...props }: DropdownMenuLabelProps) {
  return (
    <AnimateDropdownMenuLabel
      className={cn("px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]", className)}
      {...props}
    />
  );
}

function DropdownMenuSeparator({ className, ...props }: DropdownMenuSeparatorProps) {
  return (
    <AnimateDropdownMenuSeparator
      className={cn("-mx-1 my-1 h-px bg-[var(--border-subtle)]", className)}
      {...props}
    />
  );
}

function DropdownMenuShortcut({ className, ...props }: React.HTMLAttributes<HTMLElement>) {
  return (
    <kbd
      className={cn(
        "ml-auto font-mono text-[10px] font-medium tracking-wide text-[var(--text-muted)]",
        className,
      )}
      {...props}
    />
  );
}

export {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
};
