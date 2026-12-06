"use client";

import { m } from "motion/react";
import { Truck, Shield, RefreshCw, Headphones } from "lucide-react";
import { CyberHudLines, HankoStamp } from "@/components/home/neo-tokyo-accents";

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

const features = [
  {
    icon: Truck,
    title: "Free Shipping",
    japanese: "無料配送",
    description: "On orders over $100. Fast delivery worldwide.",
  },
  {
    icon: Shield,
    title: "Quality Guarantee",
    japanese: "品質保証",
    description: "All products tested and certified for outdoor use.",
  },
  {
    icon: RefreshCw,
    title: "Easy Returns",
    japanese: "簡単返品",
    description: "30-day hassle-free return policy on all items.",
  },
  {
    icon: Headphones,
    title: "Expert Support",
    japanese: "専門サポート",
    description: "Our outdoor experts are here to help you gear up.",
  },
];

export function ValueProposition() {
  return (
    <section className="py-16 md:py-20 bg-white border-t border-slate-100 relative overflow-hidden">
      <CyberHudLines code="PROTOCOL // STD-04" japaneseTag="品質保証" />

      {/* Background Kanji Watermark */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-0 overflow-hidden z-0"
      >
        <span className="absolute right-10 top-4 text-[160px] font-black text-slate-100/80 leading-none">
          信頼
        </span>
      </div>

      <div className="max-w-[1600px] mx-auto px-6 lg:px-10 relative z-10">
        {/* Features Grid Area */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
          {features.map((feature, index) => (
            <m.div
              key={feature.title}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{
                duration: 0.45,
                delay: index * 0.06,
                ease: EASE_OUT_EXPO,
              }}
              className="group relative rounded-2xl bg-white/95 border border-slate-200/75 p-6 transition-all duration-300 hover:border-slate-300 hover:shadow-sm"
            >
              {/* Premium Box Icon Container */}
              <div className="w-11 h-11 flex items-center justify-center bg-slate-950 rounded-xl mb-4 shadow-sm border border-slate-800 transition-transform duration-300 group-hover:-translate-y-0.5 relative">
                <feature.icon className="h-5 w-5 text-white" />
                <span className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-red-600/85" />
              </div>

              {/* Content Details */}
              <h3 className="font-bold text-slate-900 text-base tracking-tight">
                {feature.title}
              </h3>
              <p className="text-[10px] font-bold text-red-600/80 uppercase tracking-wider mt-0.5 mb-2.5">
                {feature.japanese}
              </p>
              <p className="text-sm text-slate-500 leading-relaxed antialiased">
                {feature.description}
              </p>
            </m.div>
          ))}
        </div>

        {/* Bottom Banner Newsletter Section */}
        <m.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.5, ease: EASE_OUT_EXPO }}
          className="mt-14 md:mt-16 relative overflow-hidden bg-slate-950 text-white p-8 md:p-12 rounded-2xl shadow-sm border border-slate-900"
        >
          {/* Cyber Grid Lines Inside Dark Banner */}
          <div
            aria-hidden="true"
            className="pointer-events-none select-none absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:36px_36px] z-0"
          />

          {/* Decorative Background Kanji & Hanko Stamp */}
          <span
            className="absolute right-6 top-1/2 -translate-y-1/2 text-[160px] font-black text-white/[0.04] leading-none pointer-events-none select-none z-0"
            aria-hidden="true"
          >
            旅
          </span>

          <div className="hidden md:block absolute right-12 top-5 z-0">
            <HankoStamp
              topChar="冒険"
              bottomChar="同盟"
              subLabel="CLUB.NTK"
              variant="light"
              className="rotate-6"
            />
          </div>

          <div className="relative z-10 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-6">
            <div>
              <p className="text-[11px] font-bold tracking-[0.25em] text-red-500 uppercase mb-1.5 flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
                <span>Join the Adventure // 冒険参加</span>
                <span className="rounded bg-[#FFE600] px-1.5 py-0.5 font-mono text-[9px] font-bold text-black tracking-widest leading-none">
                  NTK-04
                </span>
              </p>
              <h3 className="text-2xl md:text-3xl font-black tracking-tight text-white">
                Ready to Explore?
              </h3>
              <p className="text-sm text-slate-400 mt-1 max-w-xl antialiased">
                Subscribe to get exclusive product launches, gear offers, and premium adventure tips.
              </p>
            </div>

            {/* Input & Subscribe Action */}
            <div className="flex flex-col sm:flex-row gap-2.5 w-full lg:w-auto shrink-0">
              <input
                type="email"
                placeholder="Enter your email"
                className="w-full sm:w-64 px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder:text-slate-500 text-sm focus:outline-none focus:border-white/30 focus:bg-white/[0.08] transition-all"
              />
              <button className="px-6 py-3 bg-red-600 text-white text-xs font-bold uppercase tracking-wider rounded-full hover:bg-red-700 active:scale-[0.98] transition-all shadow-sm shrink-0">
                Subscribe
              </button>
            </div>
          </div>
        </m.div>
      </div>
    </section>
  );
}