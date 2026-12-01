"use client";

import { Suspense } from "react";
import { Audiowide } from "next/font/google";
import { m } from "motion/react";
import { RealtimeOrdersTable } from "@/components/admin/realtime-orders-table";
import { CyberHudLines, HankoStamp } from "@/components/ui/neo-tokyo-accents";
import { Loader2 } from "lucide-react";

const audiowide = Audiowide({ weight: "400", subsets: ["latin"] });
const CYBER_EASE = [0.22, 1, 0.36, 1] as const;

export default function AdminOrdersPage() {
  return (
    <div className="space-y-6 p-6 lg:p-8 select-none relative">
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

      {/* Endfield Header Banner */}
      <m.section
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: CYBER_EASE }}
        className="relative overflow-hidden border border-slate-200/90 bg-white/95 p-6 shadow-2xs"
      >
        <CyberHudLines code="DSP // SECTOR.03" japaneseTag={"\u6ce8\u6587\u7ba1\u7406"} hideBottomLeft />
        <m.span
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.55, ease: CYBER_EASE }}
          style={{ originX: 0 }}
          className="absolute -top-[0.5px] left-0 h-[3px] w-24 bg-[#E10600]"
        />
        <span className="absolute top-2.5 left-3 font-mono text-[10px] font-bold text-[#E10600]">+</span>
        <span className="absolute bottom-2 right-3 font-mono text-[10px] font-bold text-slate-400">+</span>

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2.5">
              <m.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.45, delay: 0.08, ease: CYBER_EASE }}
                style={{ originX: 0 }}
                className="h-0.5 w-8 bg-[#E10600]"
              />
              <span className="font-mono text-[10px] font-bold tracking-[0.25em] text-slate-400 uppercase">
                DISPATCH // ORDER TELEMETRY
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <span className={`${audiowide.className} bg-[#FFE600] px-2.5 py-1 text-xs tracking-[0.2em] text-black leading-none`}>
                03
              </span>
              <h1 className="font-heading text-2xl sm:text-3xl font-black uppercase tracking-tight text-slate-950 flex items-center">
                ORDERS <span className="text-[#E10600] mx-2 font-bold normal-case">/</span>
                <span className="normal-case text-xl sm:text-2xl font-bold text-slate-600">
                  {"\u6ce8\u6587\u7ba1\u7406\u4e2d\u5fc3"}
                </span>
              </h1>
            </div>
            <p className="text-[11px] font-mono text-slate-500 uppercase tracking-[0.18em] mt-2">
              REAL-TIME DISPATCH // SYNCHRONIZED LIVE ORDER STREAM
            </p>
          </div>

          <div className="hidden md:flex items-center gap-4 pr-4">
            <div className="flex flex-col items-end gap-1">
              <div className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.24em] text-slate-400 uppercase">
                <span className="h-1.5 w-1.5 bg-[#E10600] animate-pulse" />
                <span>STREAM // SYNC</span>
              </div>
              <span className="font-mono text-[9px] tracking-[0.2em] text-slate-400/80 uppercase">
                DISPATCH.LOG // {"\u914d\u9001\u8a18\u9332"}
              </span>
            </div>
            <HankoStamp
              topChar={"\u6ce8\u6587"}
              bottomChar={"\u7ba1\u7406"}
              subLabel="ORD.03"
              className="-rotate-3 bg-white/95"
            />
          </div>
        </div>
      </m.section>

      {/* Real-time Orders Table */}
      <Suspense
        fallback={
          <div className="flex flex-col items-center justify-center p-16 bg-white border border-slate-200/80 min-h-[260px] relative">
            <span className="absolute top-0 left-0 h-[2px] w-14 bg-[#E10600]" />
            <Loader2 className="h-6 w-6 animate-spin text-[#E10600] mb-3" />
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.25em] text-slate-400">
              CONNECTING DISPATCH FEED...
            </p>
          </div>
        }
      >
        <RealtimeOrdersTable />
      </Suspense>
    </div>
  );
}