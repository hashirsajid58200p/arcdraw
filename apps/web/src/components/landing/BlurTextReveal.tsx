"use client";

import React from "react";
import { motion } from "motion/react";

/**
 * Selective React Bits-inspired staggered word reveal for editorial headlines.
 */
export function BlurTextReveal({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  const words = text.split(" ");

  return (
    <h1 className={className}>
      {words.map((word, idx) => (
        <motion.span
          key={`${word}-${idx}`}
          initial={{ opacity: 0, y: 10, filter: "blur(4px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          transition={{
            duration: 0.35,
            delay: idx * 0.045,
            ease: [0.22, 1, 0.36, 1],
          }}
          className="mr-[0.26em] inline-block"
        >
          {word}
        </motion.span>
      ))}
    </h1>
  );
}
