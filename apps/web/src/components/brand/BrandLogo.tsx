"use client";

import { BRAND } from "@unamed/shared";
import { cn } from "@/lib/utils";

export interface BrandLogoProps {
  size?: number;
  showWordmark?: boolean;
  className?: string;
  wordmarkClassName?: string;
}

export function BrandLogo({
  size = 28,
  showWordmark = true,
  className,
  wordmarkClassName,
}: BrandLogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <img
        src="/brand/logo.webp?v=3"
        alt={BRAND.name}
        width={size}
        height={size}
        style={{ width: size, height: size }}
        className="shrink-0 object-contain drop-shadow-xs"
      />
      {showWordmark && (
        <span
          className={cn(
            "text-[15px] font-semibold tracking-tight text-[var(--text-primary)]",
            wordmarkClassName,
          )}
        >
          {BRAND.name}
        </span>
      )}
    </span>
  );
}
