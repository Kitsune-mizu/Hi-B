"use client";

import { Suspense } from "react";
import { Audiowide } from "next/font/google";
import { m } from "motion/react";
import { DashboardStats } from "@/components/admin/dashboard-stats";
import { RecentOrders } from "@/components/admin/recent-orders";
import { LowStockAlerts } from "@/components/admin/low-stock-alerts";
import { CyberHudLines, HankoStamp } from "@/components/ui/neo-tokyo-accents";
import { Loader2 } from "lucide-react";

const audiowide = Audiowide({ weight: "400", subsets: ["latin"] });
const CYBER_EASE = [0.22, 1, 0.36, 1] as const;

export default function AdminDashboard() {
  return (
    <div className="space-y-8 p-6 lg:p-8 relative">
      {/* Architectural Corner Framing Ticks */}
      <m.span
        aria-hidden="true"
        initial={{ opacity: 0, x: -4, y: -4 }}
        animate={{ opacity: 1, x: 0, y: 0 }}
        transition={{ duration: 0.4, delay: 0.14, ease: CYBER_EASE }}
        className="pointer-events-none absolute top-3 left-3 h-3 w-3 border-t border-l border-[#E10600]/80"
      />
      <m.span
        aria-hidden="true"
        initial={{ opacity: 0, x: 4, y: -4 }}
        animate={{ opacity: 1, x: 0, y: 0 }}
        transition={{ duration: 0.4, delay: 0.14, ease: CYBER_EASE }}
        className="pointer-events-none absolute top-3 right-3 h-3 w-3 border-t border-r border-slate-400/70"
      />

      <m.section
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: CYBER_EASE }}
        className="relative overflow-hidden border border-slate-200/90 bg-white/95 p-6 lg:p-8 shadow-2xs"
      >
        <CyberHudLines code="CMD // 35.6762°N" japaneseTag="管理司令室" hideBottomLeft />

        {/* Top Architectural Guide Line & Animated Red Bar */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-px bg-slate-200">
          <m.span
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.55, ease: CYBER_EASE }}
            style={{ originX: 0 }}
            className="absolute left-0 -top-[0.5px] h-[3px] w-24 bg-[#E10600]"
          />
        </div>

        <span className="absolute top-2.5 left-3 font-mono text-[10px] font-bold text-[#E10600] select-none">+</span>
        <span className="absolute bottom-2 right-3 font-mono text-[10px] font-bold text-slate-500 select-none">+</span>

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div>
            <div className="flex items-center gap-3 mb-3">
              <m.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.45, delay: 0.08, ease: CYBER_EASE }}
                style={{ originX: 0 }}
                className="h-0.5 w-8 bg-[#E10600]"
              />
              <span className="font-mono text-[10px] font-bold tracking-[0.25em] text-slate-400 uppercase">
                光る冒険 — HIKARU COMMAND // SECTOR.01
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <span className={`${audiowide.className} bg-[#FFE600] px-2.5 py-1 text-xs sm:text-sm tracking-[0.2em] text-black leading-none select-none`}>
                01
              </span>
              <h1 className="font-heading text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight text-slate-950 flex items-center uppercase">
                DASHBOARD
                <span className="text-[#E10600] mx-2.5 font-bold normal-case">/</span>
                <span className="normal-case text-xl sm:text-2xl font-bold text-slate-600">ダッシュボード</span>
              </h1>
            </div>
            <p className="mt-2.5 text-xs font-mono text-slate-500 uppercase tracking-[0.16em]">
              REAL-TIME TELEMETRY // STORE INVENTORY, DISPATCH &amp; REVENUE OVERVIEW
            </p>
          </div>

          <div className="hidden sm:flex items-center gap-4 select-none pointer-events-none pr-6">
            <div className="flex flex-col items-end gap-1">
              <div className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.24em] text-slate-400 uppercase">
                <span className="h-1.5 w-1.5 bg-[#E10600] animate-pulse" />
                <span>SYS.01 // ACTIVE</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="h-px w-12 bg-slate-200" />
                <span className="h-[2px] w-4 bg-[#E10600]/80" />
              </div>
              <span className="font-mono text-[9px] tracking-[0.2em] text-slate-400/80 uppercase">
                HIBI.ARCHIVE // 統括記録
              </span>
            </div>

            <div className="relative flex items-center justify-center px-3.5 py-1.5 border border-slate-200/80 bg-slate-50/60">
              <m.div
                animate={{ rotate: 360 }}
                transition={{ duration: 48, repeat: Infinity, ease: "linear" }}
                className="absolute h-20 w-20 rounded-full border border-dashed border-slate-300/70"
              />
              <span className="absolute -top-1 -left-1 h-2 w-2 border-t-2 border-l-2 border-[#E10600]/80" />
              <span className="absolute -bottom-1 -right-1 h-2 w-2 border-b-2 border-r-2 border-slate-400/70" />
              <span className="relative block text-4xl font-black text-slate-300/80 leading-none tracking-tighter">統括</span>
            </div>

            <HankoStamp topChar="光冒" bottomChar="認証" subLabel="ADMIN" className="-rotate-6 bg-white/95" />
          </div>
        </div>
      </m.section>

      <Suspense
        fallback={
          <div className="flex flex-col items-center justify-center p-16 bg-white border border-slate-200/80 min-h-[300px] relative">
            <span className="absolute top-0 left-0 h-[2px] w-14 bg-[#E10600]" />
            <Loader2 className="h-6 w-6 animate-spin text-[#E10600] mb-3" />
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.25em] text-slate-400">
              INITIALIZING TELEMETRY FEED...
            </p>
          </div>
        }
      >
        <div className="space-y-6">
          <DashboardStats />
          <LowStockAlerts />
          <RecentOrders />
        </div>
      </Suspense>
    </div>
  );
}