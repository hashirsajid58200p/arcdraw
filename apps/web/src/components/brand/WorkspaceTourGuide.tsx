"use client";

import { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, Lightbulb, X } from "lucide-react";
import { BRAND } from "@unamed/shared";
import { OwlMascot, type OwlPose } from "./OwlMascot";
import { cn } from "@/lib/utils";

export const TOUR_STORAGE_KEY = `${BRAND.storagePrefix}_workspace_tour_v2_done`;

interface TourKeycap {
  key: string;
  label: string;
}

interface TourStep {
  id: string;
  badge: string;
  title: string;
  body: string;
  keycaps: TourKeycap[];
  pose: OwlPose;
}

const TOUR_STEPS: TourStep[] = [
  {
    id: "canvas",
    badge: "Step 1 of 4 — Infinite Canvas",
    title: "Meet Archie, your Arcdraw Studio Architect",
    body: "Sketch rectangles, diamonds, sticky notes, or code blocks cleanly at 60fps. Hold Space + Drag to pan anywhere, and press Enter on any shape to label it.",
    keycaps: [
      { key: "R", label: "Box" },
      { key: "D", label: "Diamond" },
      { key: "A", label: "Arrow" },
      { key: "X", label: "Code" },
    ],
    pose: "hero",
  },
  {
    id: "precision",
    badge: "Step 2 of 4 — Precision & Tidy",
    title: "Inline Arrow Labels & 1-Click Auto-Tidy",
    body: "Double-click any arrow to write an inline pill label, pull quick-connect handles from any side of a selected shape, or run Auto-Tidy layout.",
    keycaps: [
      { key: "⌘K", label: "Commands" },
      { key: "Enter", label: "Edit label" },
    ],
    pose: "sketchbook",
  },
  {
    id: "collab",
    badge: "Step 3 of 4 — Live Workshop",
    title: "Cursor Chat, Comments & Team Timer",
    body: "Send ephemeral cursor chat bubbles, drop threaded comment pins on coordinates, upvote sticky notes (+1), and run a synced timer in the top island.",
    keycaps: [
      { key: "/", label: "Cursor chat" },
      { key: "C", label: "Comment pin" },
    ],
    pose: "ai",
  },
  {
    id: "ready",
    badge: "Step 4 of 4 — AI Diagram Studio",
    title: "Prompt-to-Diagram, Wireframe-to-Code & Clustering",
    body: "Open the AI Studio panel to turn plain prompts into Mermaid flowcharts, wireframes into React + Tailwind code, or brainstorm stickies into clusters.",
    keycaps: [
      { key: "Tab", label: "Mindmap child" },
      { key: "Del", label: "Remove" },
    ],
    pose: "celebrate",
  },
];

export interface WorkspaceTourGuideProps {
  open: boolean;
  onClose: () => void;
}

export function WorkspaceTourGuide({ open, onClose }: WorkspaceTourGuideProps) {
  const [stepIdx, setStepIdx] = useState(0);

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

  const step = TOUR_STEPS[stepIdx]!;
  const isLast = stepIdx === TOUR_STEPS.length - 1;

  const completeAndClose = () => {
    try {
      window.localStorage.setItem(TOUR_STORAGE_KEY, "1");
    } catch {
      // Ignore storage failures
    }
    setStepIdx(0);
    onClose();
  };

  return (
    <div
      data-testid="workspace-tour-guide"
      className="fixed bottom-20 right-4 z-40 w-[380px] max-w-[calc(100vw-2rem)]"
    >
      {stepIdx === 0 && (
        <div className="pointer-events-none relative z-10 -mb-6 flex justify-end pr-5">
          <OwlMascot pose="peeking" className="h-24 w-24 drop-shadow-md" />
        </div>
      )}

      <div className="relative rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 p-4 shadow-[var(--shadow-popover)] backdrop-blur-md">
        <div className="flex items-start justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-active-tool)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-accent)]">
            <Lightbulb className="h-3.5 w-3.5" />
            {step.badge}
          </span>
          <button
            type="button"
            onClick={completeAndClose}
            aria-label="Close tutorial"
            className="rounded-md p-1 text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">{step.title}</h3>
            <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
              {step.body}
            </p>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2.5 py-2">
          {step.keycaps.map((cap) => (
            <span key={cap.key} className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
              <kbd className="inline-flex min-w-[20px] items-center justify-center rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-sans text-[10px] font-semibold text-[var(--text-primary)] shadow-[0_1px_0_var(--border-strong)]">
                {cap.key}
              </kbd>
              <span>{cap.label}</span>
            </span>
          ))}
        </div>

        <div className="mt-3.5 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            {TOUR_STEPS.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                aria-label={`Jump to ${s.id}`}
                onClick={() => setStepIdx(idx)}
                className={cn(
                  "h-1.5 rounded-full transition-all",
                  idx === stepIdx
                    ? "w-5 bg-[var(--accent)]"
                    : "w-1.5 bg-[var(--border-strong)] hover:bg-[var(--text-muted)]",
                )}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            {stepIdx > 0 && (
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
              >
                Back
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (isLast) {
                  completeAndClose();
                } else {
                  setStepIdx((i) => Math.min(TOUR_STEPS.length - 1, i + 1));
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-foreground)] shadow-xs transition hover:bg-[var(--accent-hover)]"
            >
              {isLast ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Start Drawing
                </>
              ) : (
                <>
                  Next
                  <ArrowRight className="h-3.5 w-3.5" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
