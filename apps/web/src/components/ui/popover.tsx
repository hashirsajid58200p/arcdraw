"use client";

import * as React from "react";
import {
  Popover as PopoverPrimitive,
  PopoverContent as AnimatePopoverContent,
  PopoverPortal,
  PopoverTrigger,
  type PopoverContentProps,
} from "@animate-ui/react/primitives/radix-ui/popover";
import { cn } from "@/lib/utils";

const Popover = PopoverPrimitive.Root;

function PopoverContent({
  className,
  align = "center",
  sideOffset = 6,
  ...props
}: PopoverContentProps) {
  return (
    <PopoverPortal>
      <AnimatePopoverContent
        align={align}
        sideOffset={sideOffset}
        className={cn(
          "z-50 w-72 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-[var(--text-primary)] shadow-[var(--shadow-popover)] outline-none",
          className,
        )}
        {...props}
      />
    </PopoverPortal>
  );
}

export { Popover, PopoverContent, PopoverTrigger };
