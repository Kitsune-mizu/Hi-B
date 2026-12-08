"use client";

import { m } from "motion/react";
import { cn } from "@/lib/utils";

const CYBER_EASE = [0.22, 1, 0.36, 1] as const;

interface HankoStampProps {
  topChar: string;
  bottomChar: string;
  subLabel?: string;
  className?: string;
  variant?: "red" | "slate" | "light";
}

export function HankoStamp({
  topChar,
  bottomChar,
  subLabel,
  className,
  variant = "red",
}: HankoStampProps) {
  const palette = {
    red: "border-red-600/35 text-red-600/45 bg-red-600/[0.02] shadow-[inset_0_0_0_1px_rgba(220,38,38,0.12)]",
    slate: "border-slate-400/35 text-slate-500/45 bg-slate-900/[0.015] shadow-[inset_0_0_0_1px_rgba(100,116,139,0.12)]",
    light: "border-red-500/40 text-red-400/50 bg-red-500/[0.04] shadow-[inset_0_0_0_1px_rgba(248,113,113,0.15)]",
  }[variant];

  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none select-none inline-flex flex-col items-center justify-center border-2 rounded-sm px-2 py-1.5 font-serif leading-none",
        palette,
        className
      )}
    >
      <div className="border border-current/50 px-1.5 py-1 flex flex-col items-center gap-0.5">
        <span className="text-sm sm:text-base font-black tracking-tighter">
          {topChar}
        </span>
        <span className="h-px w-full bg-current/35" />
        <span className="text-sm sm:text-base font-black tracking-tighter">
          {bottomChar}
        </span>
      </div>
      {subLabel && (
        <span className="mt-1 text-[7px] font-mono font-bold uppercase tracking-[0.2em] opacity-80">
          {subLabel}
        </span>
      )}
    </div>
  );
}

interface CyberGridBackdropProps {
  className?: string;
  dense?: boolean;
}

export function CyberGridBackdrop({ className, dense = false }: CyberGridBackdropProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none select-none absolute inset-0 overflow-hidden z-0",
        className
      )}
    >
      <div
        className={cn(
          "absolute inset-0",
          dense
            ? "bg-[linear-gradient(to_right,rgba(15,23,42,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(15,23,42,0.035)_1px,transparent_1px)] bg-[size:44px_44px]"
            : "bg-[linear-gradient(to_right,rgba(15,23,42,0.025)_1px,transparent_1px),linear-gradient(to_bottom,rgba(15,23,42,0.025)_1px,transparent_1px)] bg-[size:64px_64px]"
        )}
      />

      <svg
        className="absolute inset-0 h-full w-full opacity-[0.45]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern
            id="neo-tokyo-hatch"
            width="24"
            height="24"
            patternTransform="rotate(45 0 0)"
            patternUnits="userSpaceOnUse"
          >
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="24"
              stroke="rgba(148,163,184,0.12)"
              strokeWidth="1"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#neo-tokyo-hatch)" />
      </svg>
    </div>
  );
}

interface CyberHudLinesProps {
  code?: string;
  japaneseTag?: string;
  className?: string;
  hideBottomLeft?: boolean;
  hideVerticalRail?: boolean;
}

export function CyberHudLines({
  code = "HIBI // SYS-01",
  japaneseTag = "新東京装備",
  className,
  hideBottomLeft = false,
  hideVerticalRail = false,
}: CyberHudLinesProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none select-none absolute inset-0 overflow-hidden z-0",
        className
      )}
    >
      {/* Top-Right Animated Cyber Circuit Trace */}
      <svg
        className="absolute right-0 top-0 w-[340px] sm:w-[460px] h-[220px] text-slate-300/80"
        viewBox="0 0 460 220"
        fill="none"
      >
        <m.path
          d="M120 0 L165 36 L460 36"
          stroke="currentColor"
          strokeWidth="1"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 0.85, ease: CYBER_EASE }}
        />
        <m.path
          d="M210 0 L242 26 L460 26"
          stroke="#E10600"
          strokeOpacity="0.45"
          strokeWidth="1.25"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 0.75, delay: 0.08, ease: CYBER_EASE }}
        />
        <m.path
          d="M360 36 L390 66 L460 66"
          stroke="currentColor"
          strokeWidth="1"
          strokeDasharray="4 4"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 0.65, delay: 0.22, ease: CYBER_EASE }}
        />
        <m.circle
          cx="165"
          cy="36"
          r="2.5"
          fill="#E10600"
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 0.75 }}
          transition={{ duration: 0.35, delay: 0.25, ease: CYBER_EASE }}
        />
        <m.circle
          cx="242"
          cy="26"
          r="2"
          fill="#64748b"
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 0.8 }}
          transition={{ duration: 0.35, delay: 0.3, ease: CYBER_EASE }}
        />
      </svg>

      {/* Bottom-Left Animated Cyber Circuit Trace (Optional) */}
      {!hideBottomLeft && (
        <svg
          className="absolute left-0 bottom-0 w-[300px] sm:w-[420px] h-[180px] text-slate-300/80"
          viewBox="0 0 420 180"
          fill="none"
        >
          <m.path
            d="M0 135 L190 135 L230 175"
            stroke="currentColor"
            strokeWidth="1"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.85, delay: 0.1, ease: CYBER_EASE }}
          />
          <m.path
            d="M0 146 L140 146 L165 170"
            stroke="#E10600"
            strokeOpacity="0.45"
            strokeWidth="1.25"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.75, delay: 0.18, ease: CYBER_EASE }}
          />
          <m.circle
            cx="190"
            cy="135"
            r="2.5"
            fill="#64748b"
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 0.8 }}
            transition={{ duration: 0.3, delay: 0.4, ease: CYBER_EASE }}
          />
          <m.circle
            cx="140"
            cy="146"
            r="2.5"
            fill="#E10600"
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 0.75 }}
            transition={{ duration: 0.3, delay: 0.45, ease: CYBER_EASE }}
          />
          <m.rect
            x="24"
            y="122"
            width="28"
            height="4"
            fill="#E10600"
            fillOpacity="0.45"
            initial={{ scaleX: 0, opacity: 0 }}
            animate={{ scaleX: 1, opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.25, ease: CYBER_EASE }}
          />
          <m.rect
            x="58"
            y="122"
            width="10"
            height="4"
            fill="#94a3b8"
            fillOpacity="0.5"
            initial={{ scaleX: 0, opacity: 0 }}
            animate={{ scaleX: 1, opacity: 1 }}
            transition={{ duration: 0.45, delay: 0.32, ease: CYBER_EASE }}
          />
        </svg>
      )}

      {/* Vertical Edge Telemetry Rail */}
      {!hideVerticalRail && (<m.div
        initial={{ opacity: 0, x: 6 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.5, delay: 0.2, ease: CYBER_EASE }}
        className="hidden md:flex flex-col items-center gap-2 absolute right-5 top-1/2 -translate-y-1/2"
      >
        <span className="h-10 w-px bg-gradient-to-b from-transparent via-red-600/50 to-slate-300/70" />
        <span className="[writing-mode:vertical-rl] font-mono text-[9px] tracking-[0.3em] text-slate-400/80 uppercase">
          {code}
        </span>
        <span className="h-1.5 w-1.5 rotate-45 border border-red-600/70 animate-pulse" />
        <span className="[writing-mode:vertical-rl] text-[10px] font-bold tracking-[0.25em] text-slate-400/70">
          {japaneseTag}
        </span>
        <span className="h-10 w-px bg-gradient-to-t from-transparent via-slate-300/70 to-red-600/50" />
      </m.div>)}
    </div>
  );
}