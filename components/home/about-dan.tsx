"use client";

import { SafeImage } from "@/components/ui/safe-image";
import { audiowide } from "@/lib/fonts";
import { m } from "motion/react";
import { CyberGridBackdrop, CyberHudLines, HankoStamp } from "@/components/home/neo-tokyo-accents";

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function AboutDan() {
  return (
    <section className="bg-white border-t border-slate-100 overflow-hidden relative">
      <CyberGridBackdrop />
      <CyberHudLines code="ORIGIN // HIKARU-01" japaneseTag="光る冒険魂" />

      {/* Decorative Kanji Watermarks & Hanko */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-0 overflow-hidden z-0"
      >
        <span className="absolute -left-10 top-16 text-[220px] font-black text-slate-100/85 leading-none">
          光
        </span>
        <span className="absolute -right-8 bottom-24 text-[210px] font-black text-slate-100/80 leading-none">
          魂
        </span>
      </div>

      {/* About Hikaru Content Section */}
      <div className="container mx-auto px-6 py-24 max-w-4xl relative z-10">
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
              道 — The Maker
            </span>

            <div className="space-y-1">
              <h2 className="text-3xl md:text-4xl font-extrabold text-slate-900 tracking-tight">
                ヒカルについて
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
              光る冒険（ヒカル・ボウケン）は、山、トレイル、東南アジアをはじめとする世界中の自然を探検してきた情熱的なアウトドア愛好家によって設立されました。品質の高い職人技と探検の精神への愛情に駆り立てられ —{" "}
              <span className="text-slate-900 font-bold border-b border-red-500/40 pb-0.5">
                光る冒険
              </span>{" "}
              — このプラットフォームは、真に優れたパフォーマンスを発揮するギアと冒険家をつなぎ合わせるために作られました。
            </p>
            <p className="text-slate-600 leading-relaxed text-base antialiased">
              光る冒険カタログのすべての製品は、耐久性、快適さ、パフォーマンスについて個別に評価されています。テクニカルなハイキングシューズから遠征グレードのバックパックまで、各アイテムは旅への献身を反映しています
              — <span className="italic text-slate-400 font-medium">旅 (tabi)</span>.
            </p>
          </m.div>

          {/* Quote Section Premium */}
          <m.blockquote
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.5, delay: 0.14, ease: EASE_OUT_EXPO }}
            className="mt-6 border-l-4 border-red-600 pl-6 text-left max-w-xl bg-slate-50/90 pr-5 py-4 rounded-r-xl border border-y-slate-100 border-r-slate-100 shadow-sm relative"
          >
            <p className="text-slate-800 italic text-lg leading-relaxed font-medium">
              「山はあなたがどれだけ準備しているかを気にしません — しかし私は気にします。」
            </p>
            <p className="text-slate-400 italic text-xs mt-1.5 font-medium tracking-wide">
              &quot;The mountain does not care how prepared you are — but I do.&quot;
            </p>
            <footer className="mt-3 text-[10px] text-slate-400 font-bold tracking-widest uppercase flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <span className="h-px w-4 bg-slate-300" /> HiB Founder
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-[9px] text-slate-500">
                SEALED{" "}
                <span className="rounded bg-[#FFE600] px-1.5 py-0.5 font-bold text-black leading-none">
                  HIB-01
                </span>
              </span>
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
        className="flex flex-col items-center pb-24 px-6 gap-4 relative z-10"
      >
        <div className="relative w-64 h-64 md:w-80 md:h-80 transition-transform duration-300 hover:scale-[1.02]">
          <SafeImage
            src="/images/hikaru-logo-calligraphy.png"
            alt="Hikaru Bouken calligraphy logo"
            fill
            className="object-contain"
            sizes="(max-width: 768px) 256px, 320px"
            priority
          />

          {/* Traditional Red Hanko Stamp Beside Calligraphy */}
          <HankoStamp
            topChar="光る"
            bottomChar="冒険"
            subLabel="OFFICIAL"
            className="absolute -right-2 bottom-6 -rotate-6 bg-white border-red-600 text-red-600 shadow-none"
          />
        </div>

        {/* Text Area below the image */}
        <div className={`${audiowide.className} flex flex-col items-center gap-1 mt-2`}>
          <span className={`${audiowide.className} text-2xl text-slate-900 tracking-tight`}>
            光る冒険
          </span>
          <span className={`${audiowide.className} text-xs text-slate-400 uppercase tracking-widest`}>
            Hikaru Adventure
          </span>
        </div>
      </m.div>
    </section>
  );
}