"use client";

import { m } from "motion/react";
import { PRODUCT_BRANDS } from "@/lib/constants";

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function BrandShowcase() {
  return (
    <section className="py-12 bg-slate-50 border-y border-slate-200/60 overflow-hidden relative">
      {/* Label Header Minimalis */}
      <m.div
        initial={{ opacity: 0, y: 10 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.4, ease: EASE_OUT_EXPO }}
        className="max-w-[1600px] mx-auto px-6 mb-10"
      >
        <div className="flex items-center justify-center gap-4">
          <div className="h-px w-12 bg-slate-200" />
          <span className="text-[10px] tracking-[0.4em] text-slate-400 uppercase font-bold whitespace-nowrap">
            Trusted by Explorers ? ?????????
          </span>
          <div className="h-px w-12 bg-slate-200" />
        </div>
      </m.div>

      {/* Container Marquee dengan Efek Fade Mask Terpadu di Sisi Kiri & Kanan */}
      <m.div
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.5, delay: 0.08, ease: EASE_OUT_EXPO }}
        className="relative w-full before:absolute before:left-0 before:top-0 before:z-10 before:h-full before:w-20 before:bg-gradient-to-r before:from-slate-50 before:to-transparent after:absolute after:right-0 after:top-0 after:z-10 after:h-full after:w-20 after:bg-gradient-to-l after:from-slate-50 after:to-transparent"
      >
        <div className="flex w-max animate-marquee hover:[animation-play-state:paused] whitespace-nowrap py-2">
          {[...PRODUCT_BRANDS, ...PRODUCT_BRANDS, ...PRODUCT_BRANDS].map((brand, index) => (
            <div
              key={`${brand}-${index}`}
              className="inline-flex flex-col items-center justify-center px-14 py-3 opacity-40 hover:opacity-100 transition-all duration-500 group cursor-default"
            >
              <div className="flex flex-col items-center transition-transform duration-500 group-hover:-translate-y-1.5 group-hover:scale-105 group-active:scale-95">
                <span className="text-xl md:text-2xl font-black text-slate-600 group-hover:text-slate-900 tracking-tighter uppercase transition-colors duration-500 font-mono">
                  {brand}
                </span>

                {brand.toLowerCase().includes("hikaru") && (
                  <span className="text-[9px] text-slate-400 font-bold tracking-widest mt-0.5 group-hover:text-red-600 transition-colors duration-500">
                    ????
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </m.div>
    </section>
  );
}
