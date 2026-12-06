"use client";

import { m } from "motion/react";
import { PRODUCT_BRANDS } from "@/lib/constants";

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function BrandShowcase() {
  return (
    <section className="py-12 bg-slate-50/90 border-y border-slate-200/70 overflow-hidden relative">
      {/* Top & Bottom Red Accent Notches */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute top-0 left-1/2 -translate-x-1/2 h-[2px] w-24 bg-red-600"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute bottom-0 left-1/2 -translate-x-1/2 h-[2px] w-24 bg-red-600/60"
      />

      {/* Subtle Horizontal Cyber Scanline */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-0 bg-[linear-gradient(to_right,rgba(15,23,42,0.02)_1px,transparent_1px)] bg-[size:64px_64px] z-0"
      />

      {/* Label Header dengan Aksen Merah */}
      <m.div
        initial={{ opacity: 0, y: 10 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.4, ease: EASE_OUT_EXPO }}
        className="max-w-[1600px] mx-auto px-6 mb-9 relative z-10"
      >
        <div className="flex items-center justify-center gap-3 sm:gap-4">
          <div className="flex items-center gap-1.5">
            <div className="h-px w-8 sm:w-12 bg-slate-300/80" />
            <div className="h-0.5 w-4 bg-red-600 rounded-full" />
          </div>

          <div className="inline-flex flex-wrap items-center justify-center gap-1.5 px-3.5 py-1 rounded-full bg-white border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <span className="text-[10px] tracking-[0.32em] text-slate-600 uppercase font-extrabold whitespace-nowrap">
              Trusted by Explorers
            </span>
            <span className="text-red-600 font-black text-xs">/</span>
            <span className="text-[11px] tracking-[0.22em] text-red-600 font-bold whitespace-nowrap">
              信頼されるブランド
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <div className="h-0.5 w-4 bg-red-600 rounded-full" />
            <div className="h-px w-8 sm:w-12 bg-slate-300/80" />
          </div>
        </div>
      </m.div>

      {/* Container Marquee dengan Efek Fade Mask Terpadu */}
      <m.div
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.5, delay: 0.08, ease: EASE_OUT_EXPO }}
        className="relative z-10 w-full before:absolute before:left-0 before:top-0 before:z-10 before:h-full before:w-20 before:bg-gradient-to-r before:from-slate-50 before:to-transparent after:absolute after:right-0 after:top-0 after:z-10 after:h-full after:w-20 after:bg-gradient-to-l after:from-slate-50 after:to-transparent"
      >
        <div className="flex w-max animate-marquee hover:[animation-play-state:paused] whitespace-nowrap py-2">
          {[...PRODUCT_BRANDS, ...PRODUCT_BRANDS, ...PRODUCT_BRANDS].map((brand, index) => (
            <div
              key={`${brand}-${index}`}
              className="inline-flex items-center group cursor-default"
            >
              <div className="inline-flex flex-col items-center justify-center px-12 py-3 opacity-50 hover:opacity-100 transition-all duration-500">
                <div className="flex flex-col items-center transition-transform duration-500 group-hover:-translate-y-1.5 group-hover:scale-105 group-active:scale-95">
                  <span className="text-xl md:text-2xl font-black text-slate-700 group-hover:text-slate-950 tracking-tighter uppercase transition-colors duration-500 font-mono">
                    {brand}
                  </span>

                  <span className="mt-1 h-0.5 w-0 bg-red-600 rounded-full transition-all duration-300 group-hover:w-8" />

                  {brand.toLowerCase().includes("hikaru") && (
                    <span className="text-[9px] text-red-600/80 font-bold tracking-widest mt-0.5 group-hover:text-red-600 transition-colors duration-500">
                      光る冒険
                    </span>
                  )}
                </div>
              </div>

              <span
                aria-hidden="true"
                className="text-red-600/30 font-mono text-xs font-bold select-none"
              >
                {"//"}
              </span>
            </div>
          ))}
        </div>
      </m.div>
    </section>
  );
}