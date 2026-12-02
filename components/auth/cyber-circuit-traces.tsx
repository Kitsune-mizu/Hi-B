"use client";

import { m } from "motion/react";

const CYBER_EASE = [0.22, 1, 0.36, 1] as const;

interface CyberCircuitTraceProps {
  variant: "light" | "dark";
}

export function CyberCircuitTopTrace({ variant }: CyberCircuitTraceProps) {
  const isDark = variant === "dark";
  const nodeFill = isDark ? "#737373" : "#A3A3A3";
  const secondaryStroke = isDark ? "#404040" : "#D4D4D4";

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 460 110"
      fill="none"
      className="pointer-events-none absolute left-6 xl:left-8 top-[92px] w-[420px] xl:w-[460px] h-[110px]"
    >
      <m.path
        d="M 105 0 L 145 40 L 460 40"
        stroke="#E10600"
        strokeOpacity="0.45"
        strokeWidth="1"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.75, ease: CYBER_EASE }}
      />
      <m.circle
        cx="145"
        cy="40"
        r="2.5"
        fill={nodeFill}
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.35, delay: 0.25, ease: CYBER_EASE }}
      />

      <m.path
        d="M 18 0 L 72 54 L 460 54"
        stroke={secondaryStroke}
        strokeOpacity={isDark ? "0.7" : "0.95"}
        strokeWidth="1"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.85, delay: 0.08, ease: CYBER_EASE }}
      />
      <m.circle
        cx="72"
        cy="54"
        r="3"
        fill="#E10600"
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 0.85 }}
        transition={{ duration: 0.35, delay: 0.2, ease: CYBER_EASE }}
      />

      <m.path
        d="M 295 54 L 330 88 L 460 88"
        stroke={secondaryStroke}
        strokeOpacity={isDark ? "0.55" : "0.8"}
        strokeWidth="1"
        strokeDasharray="4 4"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.65, delay: 0.25, ease: CYBER_EASE }}
      />
    </svg>
  );
}

export function CyberCircuitBottomTrace({ variant }: CyberCircuitTraceProps) {
  const isDark = variant === "dark";
  const nodeFill = isDark ? "#737373" : "#A3A3A3";
  const secondaryStroke = isDark ? "#262626" : "#E5E5E5";

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 360 72"
      fill="none"
      className="pointer-events-none hidden lg:block absolute right-6 xl:right-8 bottom-[52px] w-[320px] xl:w-[360px] h-[72px]"
    >
      <m.path
        d="M 0 36 L 235 36 L 271 72"
        stroke="#E10600"
        strokeOpacity={isDark ? "0.38" : "0.4"}
        strokeWidth="1"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.75, delay: 0.15, ease: CYBER_EASE }}
      />
      <m.circle
        cx="235"
        cy="36"
        r="2.5"
        fill={nodeFill}
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.3, delay: 0.45, ease: CYBER_EASE }}
      />
      <m.path
        d="M 0 22 L 285 22 L 335 72"
        stroke={secondaryStroke}
        strokeWidth="1"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.85, delay: 0.1, ease: CYBER_EASE }}
      />
      <m.circle
        cx="285"
        cy="22"
        r="3"
        fill="#E10600"
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 0.8 }}
        transition={{ duration: 0.3, delay: 0.5, ease: CYBER_EASE }}
      />
      <m.path
        d="M 0 54 L 115 54 L 133 72"
        stroke={secondaryStroke}
        strokeWidth="1"
        strokeDasharray="4 4"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.65, delay: 0.25, ease: CYBER_EASE }}
      />
    </svg>
  );
}
