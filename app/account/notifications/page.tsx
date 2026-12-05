// app/account/notifications/page.tsx

"use client";

import { m } from "motion/react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Bell } from "lucide-react";
import { NotificationsList } from "@/components/notifications/notifications-list";

export default function CustomerNotificationsPage() {
  return (
    <div className="space-y-6">
      {/* Title Header - Format diubah ke | TEXT UPPERCASE / text jepang */}
      <m.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="flex items-center gap-2 mb-2">
          <span className="h-0.5 w-6 bg-red-600 rounded-full" />
          <span className="font-mono text-[10px] font-bold tracking-[0.25em] text-slate-400 uppercase">
            USR-ALERTS // FEED
          </span>
          <span className="inline-flex items-center gap-1 rounded bg-[#FFE600] px-1.5 py-0.5 font-mono text-[9px] font-black tracking-wider text-slate-950 uppercase shadow-xs">
            LIVE
          </span>
        </div>
        <h1 className="font-heading text-2xl sm:text-3xl font-bold mb-2 flex flex-wrap items-baseline gap-y-1 uppercase">
          <span className="text-red-600 mr-2 select-none normal-case">|</span>
          NOTIFICATIONS <span className="text-red-600 mx-2 font-bold normal-case">/</span> <span className="normal-case text-lg sm:text-2xl font-bold text-slate-700">通知</span>
        </h1>
        <p className="text-xs font-medium text-slate-400 uppercase tracking-wider pl-4">Your order updates and alerts</p>
      </m.div>

      {/* Card Wrapper Modern Rounded-2xl */}
      <m.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
      >
      <Card className="relative border-slate-200/60 shadow-sm rounded-2xl bg-white overflow-hidden">
        <span
          aria-hidden="true"
          className="pointer-events-none select-none absolute top-0 left-6 h-[2px] w-12 bg-red-600"
        />
        <CardHeader className="pb-2">
          {/* Judul kartu menggunakan UPPERCASE / text jepang tanpa simbol vertikal '|' */}
          <CardTitle className="text-xs font-black text-slate-900 tracking-tight flex items-center uppercase">
            <Bell className="h-4 w-4 text-slate-400 mr-1.5 shrink-0" />
            NOTIFICATION CENTER <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">通知センター</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-2">
          <NotificationsList />
        </CardContent>
      </Card>
      </m.div>
    </div>
  );
}