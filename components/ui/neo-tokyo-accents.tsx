"use client";

import { cn } from "@/lib/utils";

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
      {/* Subtle Technical Grid */}
      <div
        className={cn(
          "absolute inset-0",
          dense
            ? "bg-[linear-gradient(to_right,rgba(15,23,42,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(15,23,42,0.035)_1px,transparent_1px)] bg-[size:44px_44px]"
            : "bg-[linear-gradient(to_right,rgba(15,23,42,0.025)_1px,transparent_1px),linear-gradient(to_bottom,rgba(15,23,42,0.025)_1px,transparent_1px)] bg-[size:64px_64px]"
        )}
      />

      {/* Diagonal Cyber Scanlines */}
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
}

export function CyberHudLines({
  code = "HIBI // SYS-01",
  japaneseTag = "新東京装備",
  className,
}: CyberHudLinesProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none select-none absolute inset-0 overflow-hidden z-0",
        className
      )}
    >
      {/* Top-Right Angled Cyber Frame */}
      <svg
        className="absolute right-0 top-0 w-[340px] sm:w-[460px] h-[220px] text-slate-300/60"
        viewBox="0 0 460 220"
        fill="none"
      >
        <path
          d="M120 0 L165 36 L460 36"
          stroke="currentColor"
          strokeWidth="1"
        />
        <path
          d="M210 0 L242 26 L460 26"
          stroke="rgba(220,38,38,0.35)"
          strokeWidth="1.25"
        />
        <path
          d="M360 36 L390 66 L460 66"
          stroke="currentColor"
          strokeWidth="1"
          strokeDasharray="4 4"
        />
        <circle cx="165" cy="36" r="2.5" fill="rgba(220,38,38,0.5)" />
        <circle cx="242" cy="26" r="2" fill="currentColor" />
      </svg>

      {/* Bottom-Left Angled Cyber Frame */}
      <svg
        className="absolute left-0 bottom-0 w-[300px] sm:w-[420px] h-[180px] text-slate-300/60"
        viewBox="0 0 420 180"
        fill="none"
      >
        <path
          d="M0 135 L190 135 L230 175"
          stroke="currentColor"
          strokeWidth="1"
        />
        <path
          d="M0 146 L140 146 L165 170"
          stroke="rgba(220,38,38,0.35)"
          strokeWidth="1.25"
        />
        <rect
          x="24"
          y="122"
          width="28"
          height="4"
          fill="rgba(220,38,38,0.3)"
        />
        <rect
          x="58"
          y="122"
          width="10"
          height="4"
          fill="rgba(148,163,184,0.4)"
        />
      </svg>

      {/* Vertical Edge Telemetry Rail */}
      <div className="hidden md:flex flex-col items-center gap-2 absolute right-5 top-1/2 -translate-y-1/2">
        <span className="h-10 w-px bg-gradient-to-b from-transparent via-red-600/40 to-slate-300/60" />
        <span className="[writing-mode:vertical-rl] font-mono text-[9px] tracking-[0.3em] text-slate-400/70 uppercase">
          {code}
        </span>
        <span className="h-1.5 w-1.5 rotate-45 border border-red-600/50" />
        <span className="[writing-mode:vertical-rl] text-[10px] font-bold tracking-[0.25em] text-slate-400/60">
          {japaneseTag}
        </span>
        <span className="h-10 w-px bg-gradient-to-t from-transparent via-slate-300/60 to-red-600/40" />
      </div>
    </div>
  );
}