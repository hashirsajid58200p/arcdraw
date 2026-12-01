"use client";

import { cn } from "@/lib/utils";

export type OwlPose =
  | "hero"
  | "signin"
  | "peeking"
  | "ai"
  | "flight"
  | "sleeping"
  | "sketchbook"
  | "celebrate";

const OWL_PATHS: Record<OwlPose, { src: string; alt: string }> = {
  hero: {
    src: "/mascot/owl-hero.webp?v=3",
    alt: "Arcdraw Great Horned Owl holding an amber-gold and charcoal drafting stylus",
  },
  signin: {
    src: "/mascot/owl-signin.webp?v=3",
    alt: "Arcdraw Great Horned Owl perched beside a golden compass key fob",
  },
  peeking: {
    src: "/mascot/owl-peeking.webp?v=3",
    alt: "Arcdraw Great Horned Owl gripping the panel edge with attentive amber gaze",
  },
  ai: {
    src: "/mascot/owl-ai.webp?v=3",
    alt: "Arcdraw Great Horned Owl in side profile gazing upward with parchment scroll",
  },
  flight: {
    src: "/mascot/owl-flight.webp?v=3",
    alt: "Arcdraw Great Horned Owl gliding mid-flight with outstretched amber-tipped wings",
  },
  sleeping: {
    src: "/mascot/owl-sleeping.webp?v=3",
    alt: "Arcdraw Great Horned Owl resting calmly atop a closed sketchbook",
  },
  sketchbook: {
    src: "/mascot/owl-sketchbook.webp?v=3",
    alt: "Arcdraw Great Horned Owl inspecting an open amber blueprint folio",
  },
  celebrate: {
    src: "/mascot/owl-celebrate.webp?v=3",
    alt: "Arcdraw Great Horned Owl spreading majestic wings in triumphant pose",
  },
};

export interface OwlMascotProps {
  pose: OwlPose;
  className?: string;
  size?: number;
  float?: boolean;
}

export function OwlMascot({ pose, className, size = 180, float = false }: OwlMascotProps) {
  const item = OWL_PATHS[pose];
  return (
    <img
      src={item.src}
      alt={item.alt}
      width={size}
      height={size}
      draggable={false}
      className={cn(
        "select-none object-contain pointer-events-none",
        float && "animate-[pulse_5s_ease-in-out_infinite]",
        className,
      )}
    />
  );
}
