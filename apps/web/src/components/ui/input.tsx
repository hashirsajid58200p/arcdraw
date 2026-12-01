"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const inputVariants = cva(
  "w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none transition-colors focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20 disabled:cursor-not-allowed disabled:opacity-50",
  {
    variants: {
      controlSize: {
        sm: "h-8 px-2.5 text-xs",
        default: "h-9 px-3 text-sm",
      },
    },
    defaultVariants: {
      controlSize: "default",
    },
  },
);

export interface InputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "size">,
    VariantProps<typeof inputVariants> {}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, controlSize, ...props }, ref) => {
    return (
      <input
        ref={ref}
        className={cn(inputVariants({ controlSize, className }))}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";

export { inputVariants };
