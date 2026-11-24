"use client";

import Image from "next/image";
import { m } from "motion/react";

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function AboutDan() {
  return (
    <section className="bg-white border-t border-slate-100 overflow-hidden">
      {/* About Hikaru Content Section */}
      <div className="container mx-auto px-6 py-24 max-w-4xl">
        <div className="flex flex-col items-center text-center gap-6">
          {/* Header & Divider */}
          <m.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
            className="flex flex-col items-center gap-4"
          >
            <span className="text-[11px] tracking-[0.3em] uppercase text-slate-400 font-bold">
              ? ? The Maker
            </span>

            <div className="space-y-1">
              <h2 className="text-3xl md:text-4xl font-extrabold text-slate-900 tracking-tight">
                ???????
              </h2>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                About Hikaru
              </p>
            </div>

            <div className="flex items-center gap-3 py-2">
              <div className="h-px w-16 bg-slate-200" />
              <div className="h-1.5 w-1.5 rounded-full bg-red-600 animate-pulse" />
              <div className="h-px w-16 bg-slate-200" />
            </div>
          </m.div>

          {/* Body Paragraphs */}
          <m.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.5, delay: 0.08, ease: EASE_OUT_EXPO }}
            className="space-y-6 max-w-2xl"
          >
            <p className="text-slate-600 leading-relaxed text-base antialiased">
              ????????????????????????????????????????????????????????????????????????
              ????????????????????????? ?{" "}
              <span className="text-slate-900 font-bold border-b border-red-500/40 pb-0.5">
                ????
              </span>{" "}
              ? ?????????????????????????????????????????????????????
            </p>
            <p className="text-slate-600 leading-relaxed text-base antialiased">
              ????????????????????????????????????????????????
              ????????????????????????????????????????????????????
              ? <span className="italic text-slate-400 font-medium">? (tabi)</span>?
            </p>
          </m.div>

          {/* Quote Section Premium */}
          <m.blockquote
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.5, delay: 0.14, ease: EASE_OUT_EXPO }}
            className="mt-6 border-l-4 border-red-600 pl-6 text-left max-w-xl bg-slate-50/80 pr-4 py-4 rounded-r-xl border border-y-slate-100 border-r-slate-100 shadow-sm"
          >
            <p className="text-slate-800 italic text-lg leading-relaxed font-medium">
              ????????????????????????? ? ????????????
            </p>
            <p className="text-slate-400 italic text-xs mt-1.5 font-medium tracking-wide">
              &quot;The mountain does not care how prepared you are ? but I do.&quot;
            </p>
            <footer className="mt-3 text-[10px] text-slate-400 font-bold tracking-widest uppercase flex items-center gap-2">
              <span className="h-px w-4 bg-slate-300" /> HiB Founder
            </footer>
          </m.blockquote>
        </div>
      </div>

      {/* Brand Logo & Calligraphy Footer Section */}
      <m.div
        initial={{ opacity: 0, scale: 0.96, y: 16 }}
        whileInView={{ opacity: 1, scale: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.55, ease: EASE_OUT_EXPO }}
        className="flex flex-col items-center pb-24 px-6 gap-4"
      >
        <div className="relative w-64 h-64 md:w-80 md:h-80 transition-transform duration-300 hover:scale-[1.02]">
          <Image
            src="/images/hikaru-logo-calligraphy.png"
            alt="Hikaru Bouken calligraphy logo ? ????"
            fill
            className="object-contain"
            sizes="(max-width: 768px) 256px, 320px"
            priority
          />
        </div>

        {/* Text Area below the image */}
        <div className="flex flex-col items-center gap-1 mt-2">
          <span className="text-2xl font-black text-slate-900 tracking-tight">
            ????
          </span>
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-widest">
            Hikaru Adventure
          </span>
        </div>
      </m.div>
    </section>
  );
}
