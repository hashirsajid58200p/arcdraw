"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { AnimatePresence, motion, type HTMLMotionProps } from "motion/react";
import { cn } from "@/lib/utils";

export type SizePresets =
  | "reset"
  | "empty"
  | "default"
  | "compact"
  | "compactLong"
  | "compactMedium"
  | "large"
  | "long"
  | "medium"
  | "tall"
  | "ultra"
  | "massive"
  | "minimalLeading"
  | "minimalTrailing";

export interface ScheduledAnimation {
  size: SizePresets;
  delay: number;
}

interface DynamicIslandState {
  size: SizePresets;
  previousSize: SizePresets;
  animationQueue: ScheduledAnimation[];
  isAnimating: boolean;
}

interface DynamicIslandContextValue {
  state: DynamicIslandState;
  setSize: (size: SizePresets) => void;
  scheduleAnimation: (animations: ScheduledAnimation[]) => void;
  presets: typeof SIZE_PRESETS;
}

const SIZE_PRESETS: Record<SizePresets, { width: number; height: number; borderRadius: number }> = {
  reset: { width: 150, height: 36, borderRadius: 9999 },
  empty: { width: 0, height: 0, borderRadius: 9999 },
  default: { width: 176, height: 36, borderRadius: 9999 },
  compact: { width: 244, height: 36, borderRadius: 9999 },
  compactLong: { width: 300, height: 36, borderRadius: 9999 },
  compactMedium: { width: 256, height: 42, borderRadius: 20 },
  medium: { width: 310, height: 112, borderRadius: 22 },
  long: { width: 356, height: 44, borderRadius: 9999 },
  large: { width: 380, height: 156, borderRadius: 24 },
  tall: { width: 340, height: 220, borderRadius: 24 },
  ultra: { width: 420, height: 280, borderRadius: 28 },
  massive: { width: 460, height: 340, borderRadius: 28 },
  minimalLeading: { width: 52, height: 36, borderRadius: 9999 },
  minimalTrailing: { width: 52, height: 36, borderRadius: 9999 },
};

const DynamicIslandContext = createContext<DynamicIslandContextValue | null>(null);

export function DynamicIslandProvider({
  children,
  initialSize = "default",
  initialAnimation = [],
}: {
  children: React.ReactNode;
  initialSize?: SizePresets;
  initialAnimation?: ScheduledAnimation[];
}) {
  const [state, setState] = useState<DynamicIslandState>({
    size: initialSize,
    previousSize: initialSize,
    animationQueue: initialAnimation,
    isAnimating: initialAnimation.length > 0,
  });

  const setSize = useCallback((size: SizePresets) => {
    setState((prev) => ({
      ...prev,
      previousSize: prev.size,
      size,
    }));
  }, []);

  const scheduleAnimation = useCallback((animations: ScheduledAnimation[]) => {
    setState((prev) => ({
      ...prev,
      animationQueue: animations,
      isAnimating: animations.length > 0,
    }));
  }, []);

  useEffect(() => {
    if (state.animationQueue.length === 0) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    let elapsed = 0;

    state.animationQueue.forEach((step, idx) => {
      elapsed += step.delay;
      const isLast = idx === state.animationQueue.length - 1;
      timers.push(
        setTimeout(() => {
          setState((prev) => ({
            ...prev,
            previousSize: prev.size,
            size: step.size,
            isAnimating: !isLast,
            animationQueue: isLast ? [] : prev.animationQueue,
          }));
        }, elapsed),
      );
    });

    return () => timers.forEach(clearTimeout);
  }, [state.animationQueue]);

  return (
    <DynamicIslandContext.Provider
      value={{ state, setSize, scheduleAnimation, presets: SIZE_PRESETS }}
    >
      {children}
    </DynamicIslandContext.Provider>
  );
}

export function useDynamicIslandSize() {
  const ctx = useContext(DynamicIslandContext);
  if (!ctx) {
    throw new Error("useDynamicIslandSize must be used within DynamicIslandProvider");
  }
  return ctx;
}

export function useScheduledAnimations(steps: ScheduledAnimation[]) {
  const { scheduleAnimation } = useDynamicIslandSize();
  useEffect(() => {
    if (steps.length > 0) {
      scheduleAnimation(steps);
    }
  }, [steps, scheduleAnimation]);
}

export function DynamicIsland({
  id,
  className,
  children,
  ...props
}: { id: string; children: React.ReactNode } & HTMLMotionProps<"div">) {
  const { state, presets } = useDynamicIslandSize();
  const dimensions = presets[state.size];

  return (
    <motion.div
      id={id}
      layout
      animate={{
        width: dimensions.width,
        height: dimensions.height,
        borderRadius: dimensions.borderRadius,
      }}
      transition={{ type: "spring", stiffness: 400, damping: 30 }}
      className={cn(
        "relative flex items-center justify-center overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-island)]",
        className,
      )}
      {...props}
    >
      <AnimatePresence mode="wait">{children}</AnimatePresence>
    </motion.div>
  );
}

export function DynamicContainer({
  className,
  children,
  ...props
}: HTMLMotionProps<"div">) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96, filter: "blur(2px)" }}
      animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
      exit={{ opacity: 0, scale: 0.96, filter: "blur(2px)" }}
      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      className={cn("flex h-full w-full items-center justify-center px-3", className)}
      {...props}
    >
      {children}
    </motion.div>
  );
}

export function DynamicTitle({ className, ...props }: HTMLMotionProps<"span">) {
  return (
    <motion.span
      className={cn("truncate text-xs font-medium text-[var(--text-primary)]", className)}
      {...props}
    />
  );
}

export function DynamicDescription({ className, ...props }: HTMLMotionProps<"span">) {
  return (
    <motion.span
      className={cn("truncate text-[11px] text-[var(--text-secondary)]", className)}
      {...props}
    />
  );
}

export function DynamicDiv({ className, ...props }: HTMLMotionProps<"div">) {
  return <motion.div className={cn("flex items-center gap-2", className)} {...props} />;
}
