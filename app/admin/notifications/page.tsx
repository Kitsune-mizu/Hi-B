"use client";

import { Audiowide } from "next/font/google";
import { m } from "motion/react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Bell } from "lucide-react";
import { NotificationsList } from "@/components/notifications/notifications-list";
import { AdminCornerTicks, AdminPageHeader } from "@/components/admin/admin-page-header";

const audiowide = Audiowide({ weight: "400", subsets: ["latin"] });
const CYBER_EASE = [0.22, 1, 0.36, 1] as const;

export default function AdminNotificationsPage() {
  return (
    <div className="space-y-6 p-6 lg:p-8 select-none relative">
      <AdminCornerTicks />

      <AdminPageHeader
        hudCode="ALR // SECTOR.05"
        hudJapaneseTag="通知警報"
        eyebrow="TELEMETRY // ALERT DISPATCH"
        sectorNumber="05"
        title="NOTIFICATIONS"
        japaneseTitle="通知センター"
        subtitle={<>SYSTEM &amp; STORE OPERATIONAL ALERTS // REAL-TIME FEED</>}
        statusLabel="ALERTS // LIVE"
        logLabel="SIGNAL.LOG // 警告監視"
        stampTopChar="通知"
        stampBottomChar="警報"
        stampSubLabel="ALR.05"
      />

      {/* Main Container */}
      <m.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.08, ease: CYBER_EASE }}
      >
        <Card className="relative shadow-2xs border-slate-200/90 rounded-none overflow-hidden bg-white/95">
          <m.span
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.55, delay: 0.14, ease: CYBER_EASE }}
            style={{ originX: 0 }}
            className="absolute top-0 left-0 h-[3px] w-20 bg-[#E10600]"
          />

          <CardHeader className="bg-slate-50/70 border-b border-slate-200/80 pb-3 pt-4 px-5">
            <CardTitle className="text-xs font-black text-slate-950 tracking-wider flex items-center uppercase">
              <span
                className={`${audiowide.className} bg-slate-950 text-[#FFE600] text-[9px] px-1.5 py-0.5 mr-2.5`}
              >
                LOG
              </span>
              <Bell className="h-4 w-4 text-[#E10600] mr-2 shrink-0" />
              NOTIFICATION CENTER <span className="text-[#E10600] mx-2 font-bold normal-case">/</span>
              <span className="normal-case font-bold text-slate-500">通知履歴</span>
            </CardTitle>
          </CardHeader>

          <CardContent className="p-4 sm:p-6 bg-white">
            <NotificationsList />
          </CardContent>
        </Card>
      </m.div>
    </div>
  );
}
