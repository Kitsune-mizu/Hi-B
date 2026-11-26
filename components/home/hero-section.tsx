"use client";

import Link from "next/link";
import { m } from "motion/react";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";
import { CyberGridBackdrop, CyberHudLines, HankoStamp } from "@/components/home/neo-tokyo-accents";

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function HeroSection() {
  return (
    <section className="relative overflow-hidden bg-white">
      <CyberGridBackdrop dense />
      <CyberHudLines code="SECTOR // 35.6762°N" japaneseTag="冒険を始めよう" />

      {/* Right Hanko Stamp & Left Crosshair */}
      <div className="pointer-events-none select-none absolute inset-0 z-[1]">
        <div className="hidden md:flex flex-col items-end absolute right-10 top-24">
          <HankoStamp
            topChar="光冒"
            bottomChar="認証"
            subLabel="HIBI.JP"
            className="-rotate-6"
          />
        </div>

        {/* Left Corner Crosshair */}
        <div className="hidden sm:flex items-center gap-2 absolute left-8 top-12 font-mono text-[10px] tracking-[0.25em] text-slate-400/75">
          <span className="text-red-600/70 font-bold">+</span>
          <span>NTK-2099 // OUTDOOR SPEC</span>
        </div>
      </div>

      <div className="max-w-[1600px] mx-auto px-6 lg:px-10 relative z-10 pt-24 pb-8 md:pt-32 md:pb-10 lg:pt-36 lg:pb-12">
        <div className="max-w-4xl relative">
          {/* Japanese Subtitle */}
          <m.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
            className="flex items-center gap-3 mb-6"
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
            className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-black tracking-tight text-slate-950 leading-[1.1] text-balance"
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
            className="mt-8 text-base md:text-lg text-slate-600 leading-relaxed max-w-2xl antialiased"
          >
            Premium outdoor equipment crafted for those who seek adventure. From
            mountain trails to urban paths, we outfit your journey with ultra-durable gear.
          </m.p>

          {/* Japanese Tagline */}
          <m.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.16, ease: EASE_OUT_EXPO }}
            className="mt-4 text-xs font-semibold text-slate-400 tracking-wide uppercase"
          >
            冒険を始めよう — Walk the mountain and path
          </m.p>

          {/* Call to Actions (CTAs) */}
          <m.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2, ease: EASE_OUT_EXPO }}
            className="mt-10 flex flex-col sm:flex-row items-stretch sm:items-center gap-4"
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

          {/* Stats Row */}
          <m.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.26, ease: EASE_OUT_EXPO }}
            className="mt-20 pt-10 border-t border-slate-200/80 relative"
          >
            {/* Accent Red Notch on Divider */}
            <div className="absolute -top-[1.5px] left-0 h-[3px] w-16 bg-red-600" />

            <div className="grid grid-cols-3 gap-4 sm:gap-8 md:gap-16">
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
          </m.div>
        </div>
      </div>

      {/* Bottom Decorative Smooth Line */}
      <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-slate-300 to-transparent" />
    </section>
  );
}