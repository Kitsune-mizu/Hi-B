"use client";

import { m, MotionConfig } from "motion/react";

const CYBER_EASE = [0.22, 1, 0.36, 1] as const;

export function JapaneseLoader() {
  return (
    <MotionConfig reducedMotion="user">
      <div
        role="status"
        aria-label="Loading"
        className="fixed inset-0 z-50 h-dvh w-full flex flex-col items-center justify-center bg-white text-black overflow-hidden select-none"
      >
        {/* Neo-Tokyo Architectural Hairlines */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-14 sm:top-20 h-px bg-neutral-200/80"
        >
          <m.span
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.45, ease: CYBER_EASE }}
            style={{ originX: 0 }}
            className="absolute left-8 sm:left-14 -top-[0.5px] h-[2px] w-12 bg-[#E10600]"
          />
          <span className="absolute left-4 sm:left-8 -top-[7px] font-mono text-[10px] leading-none text-[#E10600]">
            +
          </span>
          <span className="absolute right-4 sm:right-8 -top-[7px] font-mono text-[10px] leading-none text-neutral-400">
            +
          </span>
        </div>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-14 sm:bottom-20 h-px bg-neutral-200/80"
        >
          <m.span
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.45, delay: 0.06, ease: CYBER_EASE }}
            style={{ originX: 1 }}
            className="absolute right-8 sm:right-14 -top-[0.5px] h-[2px] w-12 bg-[#E10600]"
          />
          <span className="absolute left-4 sm:left-8 -top-[7px] font-mono text-[10px] leading-none text-neutral-400">
            +
          </span>
          <span className="absolute right-4 sm:right-8 -top-[7px] font-mono text-[10px] leading-none text-[#E10600]">
            +
          </span>
        </div>

        {/* Top Minimal Telemetry */}
        <div className="absolute top-6 sm:top-8 inset-x-6 sm:inset-x-10 flex items-center justify-between font-mono text-[10px] leading-none tracking-[0.22em] text-neutral-400 uppercase">
          <span>HIKARU BOUKEN {"//"} SYS.LOAD</span>
          <span className="flex items-center gap-1.5 text-neutral-500">
            <span className="h-1.5 w-1.5 bg-[#E10600]" />
            TOKYO-NODE
          </span>
        </div>

        {/* Large Watermark Kanji (Ukuran Terkunci Agar Bebas Glitch) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
        >
          <div className="relative flex items-center justify-center">
            <span className="absolute -translate-x-28 sm:-translate-x-44 lg:-translate-x-56 -translate-y-16 sm:-translate-y-20 text-[130px] sm:text-[180px] lg:text-[215px] font-black leading-none text-neutral-400/20">
              読
            </span>
            <span className="absolute translate-x-28 sm:translate-x-44 lg:translate-x-56 translate-y-16 sm:translate-y-20 text-[130px] sm:text-[180px] lg:text-[215px] font-black leading-none text-neutral-400/20">
              込
            </span>
          </div>
        </div>

        {/* Center Circular Emblem & Spinner (Muncul Instan Tanpa Delay Opacity) */}
        <div className="relative z-10 flex flex-col items-center">
          <div className="relative flex h-32 w-32 items-center justify-center">
            {/* Crosshair Axis */}
            <div className="absolute inset-x-[-32px] h-px bg-gradient-to-r from-transparent via-neutral-300/80 to-transparent" />
            <div className="absolute inset-y-[-32px] w-px bg-gradient-to-b from-transparent via-neutral-300/80 to-transparent" />

            {/* Outer Dashed Telemetry Circle */}
            <m.div
              animate={{ rotate: 360 }}
              transition={{ duration: 28, repeat: Infinity, ease: "linear" }}
              className="absolute inset-0 rounded-full border border-dashed border-neutral-300"
            />

            {/* Active Red Circular Spinner (CSS Spin agar langsung berputar sejak frame 0) */}
            <div
              className="absolute inset-2.5 rounded-full border-[2.5px] border-neutral-200 border-t-[#E10600] border-r-[#E10600] animate-spin"
              style={{ animationDuration: "1.1s" }}
            />

            {/* Inner Circular Core with Larger Kanji */}
            <div className="relative flex h-16 w-16 items-center justify-center rounded-full bg-neutral-50 border border-neutral-200">
              <span className="text-2xl sm:text-3xl font-bold leading-none text-neutral-500">
                光
              </span>
            </div>

            {/* Endfield Yellow Micro Node Badge */}
            <span className="absolute -bottom-2 rounded-full bg-[#FFE600] px-2.5 py-0.5 font-mono text-[10px] font-bold leading-none tracking-[0.18em] text-black">
              00
            </span>
          </div>
        </div>

        {/* Bottom Japanese Accent Label */}
        <div className="absolute bottom-20 sm:bottom-24 z-10 flex flex-col items-center text-center space-y-2">
          <div className="flex items-center justify-center gap-3">
            <span className="h-px w-6 bg-neutral-300" />
            <p className="font-mono text-xs font-semibold leading-none tracking-[0.22em] text-black uppercase">
              LOADING <span className="text-[#E10600] mx-1">{"//"}</span> 読込中
            </p>
            <span className="h-px w-6 bg-neutral-300" />
          </div>
          <p className="font-mono text-[11px] leading-none tracking-wider text-neutral-500">
            お待ちください
          </p>
        </div>
      </div>
    </MotionConfig>
  );
}