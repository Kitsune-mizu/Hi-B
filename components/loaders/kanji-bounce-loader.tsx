"use client";

import { m, MotionConfig } from "motion/react";

const BOUNCING_KANJI = ["読", "込", "中"] as const;

export function KanjiBounceLoader() {
  return (
    <MotionConfig reducedMotion="user">
      <div
        role="status"
        aria-live="polite"
        aria-label="Loading"
        className="min-h-[60dvh] w-full flex items-center justify-center select-none pointer-events-none"
      >
        <div className="flex items-center gap-2.5">
          {BOUNCING_KANJI.map((char, idx) => (
            <m.span
              key={char}
              animate={{ y: [0, -8, 0] }}
              transition={{
                duration: 0.7,
                repeat: Infinity,
                repeatDelay: 0.12,
                delay: idx * 0.14,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="inline-block text-2xl font-bold leading-none text-neutral-400"
            >
              {char}
            </m.span>
          ))}
        </div>
      </div>
    </MotionConfig>
  );
}