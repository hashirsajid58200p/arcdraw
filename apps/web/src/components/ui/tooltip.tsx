"use client";

import * as React from "react";
import {
  Tooltip as TooltipPrimitive,
  TooltipContent as AnimateTooltipContent,
  TooltipPortal,
  TooltipProvider,
  TooltipTrigger,
  type TooltipContentProps,
} from "@animate-ui/react/primitives/radix-ui/tooltip";
import { cn } from "@/lib/utils";

const Tooltip = TooltipPrimitive.Root;

function TooltipContent({
  className,
  sideOffset = 6,
  ...props
}: TooltipContentProps) {
  return (
    <TooltipPortal>
      <AnimateTooltipContent
        sideOffset={sideOffset}
        className={cn(
          "z-50 rounded-md border border-[var(--border-subtle)] bg-[var(--text-primary)] px-2.5 py-1 text-xs font-medium text-[var(--bg-surface)] shadow-sm",
          className,
        )}
        {...props}
      />
    </TooltipPortal>
  );
}

export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger };
