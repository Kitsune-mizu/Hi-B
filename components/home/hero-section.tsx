"use client";

import Link from "next/link";
import { Audiowide } from "next/font/google";
import { m } from "motion/react";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";
import { CyberGridBackdrop, CyberHudLines, HankoStamp } from "@/components/home/neo-tokyo-accents";

const audiowide = Audiowide({
  weight: "400",
  subsets: ["latin"],
});

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function HeroSection() {
  return (
    <section className="relative overflow-hidden bg-white">
      <CyberGridBackdrop dense />
      <CyberHudLines code="SECTOR // 35.6762°N" japaneseTag="冒険を始めよう" />

      {/* Background Showcase Zone, Right Hanko Stamp & Left Crosshair */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-0 overflow-hidden z-[1]"
      >
        {/* Top-Right Showcase Zone: Intricate Kanji (嶺) + Cutout Number (01) */}
        <div className="hidden lg:flex items-center justify-center absolute top-0 bottom-[28%] left-[52%] right-0 border-b border-l border-slate-200/75 bg-gradient-to-br from-slate-50/40 via-white/20 to-slate-100/35 pr-10 xl:pr-14">
          {/* Bottom-Left Corner Crosshair & Red Accent Notch */}
          <span className="absolute -bottom-[1.5px] left-0 h-[3px] w-14 bg-red-600/80" />
          <span className="absolute -bottom-2.5 -left-2 font-mono text-xs font-bold text-red-600/70">
            +
          </span>

          {/* Top Telemetry Tags */}
          <div className="absolute top-3.5 left-5 flex items-center gap-2 font-mono text-[10px] tracking-[0.24em] text-slate-400/80 uppercase">
            <span className="h-1.5 w-1.5 bg-red-600/75" />
            <span>ELEV // 3776M</span>
            <span className="text-slate-300">/</span>
            <span className="font-sans font-bold text-slate-400/70">山岳仕様</span>
          </div>

          <span className="absolute top-12 right-32 xl:right-36 font-mono text-[10px] tracking-[0.28em] text-slate-400/75 uppercase">
            SECTOR.01 // 嶺 PEAK-NODE
          </span>

          {/* Subtle Technical Target Rings Behind Kanji */}
          <div className="relative flex items-center justify-center w-full h-full">
            <div className="absolute h-[240px] w-[240px] xl:h-[290px] xl:w-[290px] rounded-full border border-dashed border-slate-200/70" />
            <div className="absolute h-[180px] w-[180px] xl:h-[215px] xl:w-[215px] rounded-full border border-slate-200/50" />
            <div className="absolute inset-x-10 h-px bg-gradient-to-r from-transparent via-slate-200/70 to-transparent" />
            <div className="absolute inset-y-8 w-px bg-gradient-to-b from-transparent via-slate-200/70 to-transparent" />

            {/* Oversized Intricate Kanji (嶺) */}
            <span className="relative text-[240px] xl:text-[290px] 2xl:text-[320px] font-black text-slate-200/45 leading-none tracking-tighter">
              嶺
            </span>

            {/* Centered Rounded Audiowide Number (01) */}
            <span
              className={`${audiowide.className} absolute rounded-2xl border border-slate-200/65 bg-white px-5 py-2 text-4xl xl:text-5xl 2xl:text-6xl tracking-[0.22em] text-slate-200/55 leading-none shadow-[0_2px_12px_rgba(15,23,42,0.02)]`}
            >
              01
            </span>
          </div>

          {/* Bottom Coordinate & Accent Bars */}
          <div className="absolute bottom-3 left-5 right-12 xl:right-16 flex items-center justify-between font-mono text-[9px] tracking-[0.25em] text-slate-400/70 uppercase">
            <span>35°21&apos;38&quot;N 138°43&apos;39&quot;E</span>
            <div className="flex items-center gap-1.5">
              <span className="h-1 w-6 bg-red-600/40" />
              <span className="h-1 w-2 bg-slate-300/70" />
              <span>HIBI.ARCHIVE</span>
            </div>
          </div>
        </div>

        {/* Fixed Top-Right Hanko Stamp */}
        <div className="hidden md:flex flex-col items-end absolute right-10 top-24 z-[2]">
          <HankoStamp
            topChar="光冒"
            bottomChar="認証"
            subLabel="HIBI.JP"
            className="-rotate-6 bg-white/90"
          />
        </div>

        {/* Left Corner Crosshair */}
        <div className="hidden sm:flex items-center gap-2 absolute left-8 top-10 font-mono text-[10px] tracking-[0.25em] text-slate-400/75">
          <span className="text-red-600/70 font-bold">+</span>
          <span>NTK-2099 // OUTDOOR SPEC</span>
        </div>
      </div>

      <div className="max-w-[1600px] mx-auto px-6 lg:px-10 relative z-10 pt-20 pb-8 md:pt-24 md:pb-10 lg:pt-28 lg:pb-10">
        <div className="max-w-4xl relative">
          {/* Japanese Subtitle */}
          <m.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
            className="flex items-center gap-3 mb-4"
          >
            <div className="h-0.5 w-8 bg-red-600 rounded-full" />
            <span className="text-[11px] font-bold tracking-[0.25em] text-slate-400 uppercase">
              光る冒険 — Hikaru Adventure
            </span>
          </m.div>

          {/* Main Heading */}
          <m.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.06, ease: EASE_OUT_EXPO }}
            className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-black tracking-tight text-slate-950 leading-[1.08] text-balance"
          >
            Gear for the
            <br />
            <span className="relative inline-block mt-1">
              Modern Explorer
              <svg
                className="absolute -bottom-2 left-0 w-full h-3 text-red-600"
                viewBox="0 0 200 12"
                preserveAspectRatio="none"
              >
                <path
                  d="M0,8 Q50,0 100,8 T200,8"
                  stroke="currentColor"
                  strokeWidth="3"
                  fill="none"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </m.h1>

          {/* Description */}
          <m.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.12, ease: EASE_OUT_EXPO }}
            className="mt-6 text-base md:text-lg text-slate-600 leading-relaxed max-w-2xl antialiased"
          >
            Premium outdoor equipment crafted for those who seek adventure. From
            mountain trails to urban paths, we outfit your journey with ultra-durable gear.
          </m.p>

          {/* Japanese Tagline */}
          <m.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.16, ease: EASE_OUT_EXPO }}
            className="mt-3 text-xs font-semibold text-slate-400 tracking-wide uppercase"
          >
            冒険を始めよう — Walk the mountain and path
          </m.p>

          {/* Call to Actions (CTAs) */}
          <m.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2, ease: EASE_OUT_EXPO }}
            className="mt-7 flex flex-col sm:flex-row items-stretch sm:items-center gap-4"
          >
            <Button
              asChild
              size="lg"
              className="bg-slate-900 text-white hover:bg-slate-800 gap-2 px-8 h-12 rounded-xl text-sm font-semibold tracking-wide transition-colors shadow-sm"
            >
              <Link href="/products">
                Shop Collection
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>

            <Button
              asChild
              variant="outline"
              size="lg"
              className="border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 h-12 px-8 rounded-xl text-sm font-semibold tracking-wide transition-colors shadow-sm"
            >
              <Link href="/products?category=featured">View Featured</Link>
            </Button>
          </m.div>
        </div>

        {/* Stats Row + Aligned Bottom-Right Kanji (冒険) & Cyber Accents */}
        <m.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.26, ease: EASE_OUT_EXPO }}
          className="mt-12 md:mt-14 pt-7 border-t border-slate-200/80 relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8"
        >
          {/* Accent Red Notch on Divider */}
          <div className="absolute -top-[1.5px] left-0 h-[3px] w-16 bg-red-600" />

          {/* Left: 3 Stats */}
          <div className="grid grid-cols-3 gap-4 sm:gap-8 md:gap-16 max-w-2xl w-full">
            <div>
              <p className="text-2xl sm:text-3xl md:text-4xl font-black text-slate-900 tracking-tight">
                6+
              </p>
              <p className="mt-1 text-xs font-bold text-slate-500 uppercase tracking-wide">
                Brands
              </p>
              <p className="text-[10px] text-slate-400 font-medium mt-0.5">
                ブランド
              </p>
            </div>

            <div>
              <p className="text-2xl sm:text-3xl md:text-4xl font-black text-slate-900 tracking-tight">
                100+
              </p>
              <p className="mt-1 text-xs font-bold text-slate-500 uppercase tracking-wide">
                Products
              </p>
              <p className="text-[10px] text-slate-400 font-medium mt-0.5">
                製品
              </p>
            </div>

            <div>
              <p className="text-2xl sm:text-3xl md:text-4xl font-black text-slate-900 tracking-tight">
                1k+
              </p>
              <p className="mt-1 text-xs font-bold text-slate-500 uppercase tracking-wide">
                Explorers
              </p>
              <p className="text-[10px] text-slate-400 font-medium mt-0.5">
                冒険者
              </p>
            </div>
          </div>

          {/* Right: Unclipped Kanji (冒険) Aligned with Stats Row + Cyber Accents */}
          <div
            aria-hidden="true"
            className="hidden lg:flex items-center gap-5 pointer-events-none select-none pr-8 xl:pr-12"
          >
            {/* Telemetry Tag & Divider Line */}
            <div className="flex flex-col items-end gap-1.5">
              <div className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.26em] text-slate-400/85 uppercase">
                <span className="h-1.5 w-1.5 bg-red-600/75" />
                <span>LOG.02 // BOKEN</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="h-px w-16 bg-slate-200" />
                <span className="h-[2px] w-5 bg-red-600/60" />
              </div>
              <span className="font-mono text-[9px] tracking-[0.22em] text-slate-400/65 uppercase">
                FIELD-READY // 冒険記録
              </span>
            </div>

            {/* Framed Kanji Box (Full, No Clipping) */}
            <div className="relative px-4 py-2 border border-slate-200/70 bg-slate-50/40">
              <span className="absolute -top-1 -left-1 h-2 w-2 border-t-2 border-l-2 border-red-600/65" />
              <span className="absolute -bottom-1 -right-1 h-2 w-2 border-b-2 border-r-2 border-slate-400/65" />
              <span className="block text-[96px] xl:text-[112px] font-black text-slate-200/55 leading-none tracking-tighter">
                冒険
              </span>
            </div>
          </div>
        </m.div>
      </div>

      {/* Bottom Decorative Smooth Line */}
      <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-slate-300 to-transparent" />
    </section>
  );
}