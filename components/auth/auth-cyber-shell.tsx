"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { Audiowide } from "next/font/google";
import { m, MotionConfig } from "motion/react";
import {
  CyberCircuitTopTrace,
  CyberCircuitBottomTrace,
} from "@/components/auth/cyber-circuit-traces";

const audiowide = Audiowide({
  weight: "400",
  subsets: ["latin"],
});

const CYBER_EASE = [0.22, 1, 0.36, 1] as const;

export interface AuthCyberShellProps {
  kanji: string;
  nodeCode: string;
  nodeLabel: string;
  portalSubtitle: string;
  sectorTag: string;
  badgeText: string;
  badgeIcon?: ReactNode;
  title: string;
  japaneseSubtitle: string;
  description: string;
  leftExtra?: ReactNode;
  mobileSubtitle?: string;
  children: ReactNode;
}

export function AuthCyberShell({
  kanji,
  nodeCode,
  nodeLabel,
  portalSubtitle,
  sectorTag,
  badgeText,
  badgeIcon,
  title,
  japaneseSubtitle,
  description,
  leftExtra,
  mobileSubtitle = "Member Portal",
  children,
}: AuthCyberShellProps) {
  return (
    <MotionConfig reducedMotion="user">
      <div className="h-dvh w-full overflow-hidden flex flex-col lg:flex-row bg-white text-black">
        {/* Left Panel - Branding, Logo, Kanji Watermark & Cyber Circuit Lines */}
        <div className="hidden lg:flex lg:w-1/2 h-full bg-neutral-50 border-r border-neutral-200/90 flex-col justify-between px-10 xl:px-12 py-9 xl:py-10 relative overflow-hidden">
          {/* Neo-Tokyo Architectural Structural Guide Lines (Left Panel) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-6 xl:left-8 w-px bg-neutral-200/85"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-[92px] h-px bg-neutral-200/85"
          >
            <m.span
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.55, ease: CYBER_EASE }}
              style={{ originX: 0 }}
              className="absolute left-11 xl:left-14 -top-[0.5px] h-[2px] w-14 bg-[#E10600]"
            />
            <span className="absolute left-[20.5px] xl:left-[28.5px] -top-[7px] font-mono text-[10px] text-[#E10600]">
              +
            </span>
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-[52px] h-px bg-neutral-200/85"
          >
            <span className="absolute left-[20.5px] xl:left-[28.5px] -top-[7px] font-mono text-[10px] text-neutral-400">
              +
            </span>
          </div>

          <CyberCircuitTopTrace variant="light" />

          {/* Top Brand Logo & Telemetry */}
          <m.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: CYBER_EASE }}
            className="relative z-10 flex items-center justify-between"
          >
            <Link href="/" className="flex items-center gap-3 group">
              <div className="relative flex h-10 w-10 shrink-0 items-center justify-center bg-black transition-transform duration-300 group-hover:scale-[1.03]">
                <span className="text-xl font-bold text-white font-heading">
                  光
                </span>
                <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#E10600]" />
              </div>
              <div className="flex flex-col">
                <span
                  className={`${audiowide.className} text-lg xl:text-xl tracking-[0.14em] text-black leading-none`}
                >
                  HIKARU BOUKEN
                </span>
                <span className="mt-1.5 font-mono text-[10px] tracking-[0.24em] text-neutral-500 uppercase">
                  光る冒険 // {portalSubtitle}
                </span>
              </div>
            </Link>

            <div className="flex items-center gap-2 font-mono text-[10px] tracking-[0.22em] text-neutral-500 uppercase">
              <span className="font-bold text-[#E10600]">+</span>
              <span>{sectorTag}</span>
            </div>
          </m.div>

          {/* Center/Right Kanji Watermark + Endfield Yellow Node Badge */}
          <div
            aria-hidden="true"
            className="pointer-events-none select-none relative z-10 my-auto flex flex-col items-end pr-2 xl:pr-6"
          >
            <div className="relative flex items-center justify-center">
              {/* Crosshair Axis Lines Behind Kanji */}
              <div className="absolute inset-x-[-36px] xl:inset-x-[-56px] h-px bg-gradient-to-r from-transparent via-neutral-300/90 to-transparent" />
              <div className="absolute inset-y-[-36px] xl:inset-y-[-56px] w-px bg-gradient-to-b from-transparent via-neutral-300/90 to-transparent" />

              <m.div
                animate={{ rotate: 360 }}
                transition={{ duration: 48, repeat: Infinity, ease: "linear" }}
                className="absolute h-[220px] w-[220px] xl:h-[275px] xl:w-[275px] rounded-full border border-dashed border-neutral-300/90"
              />
              <div className="absolute h-[160px] w-[160px] xl:h-[200px] xl:w-[200px] rounded-full border border-neutral-200" />

              <m.span
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.6, ease: CYBER_EASE }}
                className="font-heading text-[200px] xl:text-[255px] font-black leading-none tracking-tighter text-black/[0.04]"
              >
                {kanji}
              </m.span>

              <m.span
                key={nodeCode}
                initial={{ opacity: 0, scale: 0.88, y: 6 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ duration: 0.42, delay: 0.1, ease: CYBER_EASE }}
                className={`${audiowide.className} absolute rounded-2xl bg-[#FFE600] px-4 py-2 xl:px-5 xl:py-2.5 text-2xl xl:text-3xl tracking-[0.22em] text-black leading-none tabular-nums`}
              >
                {nodeCode}
              </m.span>
            </div>

            <m.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.45, delay: 0.2 }}
              className="mt-4 flex items-center gap-2 font-mono text-[10px] tracking-[0.22em] text-neutral-500 uppercase"
            >
              <span className="h-1.5 w-1.5 bg-[#E10600]" />
              <span>{nodeLabel}</span>
            </m.div>
          </div>

          {/* Lower-Left Heading & Description */}
          <m.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.48, delay: 0.12, ease: CYBER_EASE }}
            className="relative z-10 space-y-4"
          >
            <div className="inline-flex items-center gap-2 border border-neutral-200 bg-white px-3 py-1.5 text-neutral-700">
              {badgeIcon ?? <span className="h-1.5 w-1.5 bg-[#E10600]" />}
              <span className="font-mono text-[10px] tracking-[0.2em] uppercase">
                {badgeText}
              </span>
            </div>

            <h1 className="font-heading text-3xl xl:text-4xl font-bold leading-tight text-black">
              {title}
              <br />
              <span className="text-neutral-400">{japaneseSubtitle}</span>
            </h1>
            <p className="text-sm text-neutral-600 max-w-md leading-relaxed">
              {description}
            </p>

            {leftExtra}
          </m.div>

          {/* Bottom Copyright & Coordinates */}
          <div className="relative z-10 flex items-center justify-between pt-4 font-mono text-[11px] text-neutral-400">
            <span>
              &copy; {new Date().getFullYear()} Hikaru Bouken. All rights reserved.
            </span>
            <span className="hidden xl:inline text-[9px] tracking-[0.22em] uppercase">
              TOKYO-NODE
            </span>
          </div>
        </div>

        {/* Right Panel - Clean Full-Height White Form (No Scroll) */}
        <div className="flex-1 h-full flex items-center justify-center px-6 sm:px-10 bg-white relative overflow-hidden">
          {/* Neo-Tokyo Architectural Structural Guide Lines (Right Panel — Aligned with Left Panel) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-6 xl:right-8 w-px bg-neutral-200/85"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-[92px] h-px bg-neutral-200/85"
          >
            <span className="absolute right-[20.5px] xl:right-[28.5px] -top-[7px] font-mono text-[10px] text-neutral-400">
              +
            </span>
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-[52px] h-px bg-neutral-200/85"
          >
            <m.span
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.55, delay: 0.1, ease: CYBER_EASE }}
              style={{ originX: 1 }}
              className="absolute right-11 xl:right-14 -top-[0.5px] h-[2px] w-14 bg-[#E10600]"
            />
            <span className="absolute right-[20.5px] xl:right-[28.5px] -top-[7px] font-mono text-[10px] text-[#E10600]">
              +
            </span>
          </div>

          <CyberCircuitBottomTrace variant="light" />

          {/* Mobile/Tablet Background Indicator (< lg) */}
          <div
            aria-hidden="true"
            className="pointer-events-none select-none absolute inset-x-0 top-6 flex items-center justify-center lg:hidden"
          >
            <span className="font-heading text-[130px] font-black leading-none text-black/[0.03]">
              {kanji}
            </span>
            <m.span
              key={nodeCode}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.35, ease: CYBER_EASE }}
              className={`${audiowide.className} absolute rounded-xl bg-[#FFE600] px-3 py-1 text-base tracking-[0.22em] text-black tabular-nums`}
            >
              {nodeCode}
            </m.span>
          </div>

          <m.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.06, ease: CYBER_EASE }}
            className="relative z-10 w-full max-w-md"
          >
            {/* Architectural Corner Framing Ticks */}
            <m.span
              aria-hidden="true"
              initial={{ opacity: 0, x: -4, y: -4 }}
              animate={{ opacity: 1, x: 0, y: 0 }}
              transition={{ duration: 0.4, delay: 0.16, ease: CYBER_EASE }}
              className="pointer-events-none absolute -top-4 -left-4 h-3 w-3 border-t border-l border-[#E10600]/80"
            />
            <m.span
              aria-hidden="true"
              initial={{ opacity: 0, x: 4, y: 4 }}
              animate={{ opacity: 1, x: 0, y: 0 }}
              transition={{ duration: 0.4, delay: 0.16, ease: CYBER_EASE }}
              className="pointer-events-none absolute -bottom-4 -right-4 h-3 w-3 border-b border-r border-neutral-300"
            />

            {/* Mobile Brand Logo */}
            <div className="lg:hidden mb-5">
              <Link href="/" className="flex items-center gap-3">
                <div className="relative flex h-9 w-9 shrink-0 items-center justify-center bg-black">
                  <span className="text-lg font-bold text-white font-heading">
                    光
                  </span>
                  <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#E10600]" />
                </div>
                <div className="flex flex-col">
                  <span
                    className={`${audiowide.className} text-base sm:text-lg tracking-[0.14em] text-black leading-none`}
                  >
                    HIKARU BOUKEN
                  </span>
                  <span className="mt-1 font-mono text-[10px] tracking-[0.22em] text-neutral-500 uppercase">
                    光る冒険 // {mobileSubtitle}
                  </span>
                </div>
              </Link>
            </div>

            {children}
          </m.div>
        </div>
      </div>
    </MotionConfig>
  );
}
