// app/account/notifications/page.tsx

"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Bell } from "lucide-react";
import { NotificationsList } from "@/components/notifications/notifications-list";

export default function CustomerNotificationsPage() {
  return (
    <div className="space-y-6">
      {/* Title Header - Format diubah ke | TEXT UPPERCASE / text jepang */}
      <div>
        <h1 className="font-heading text-3xl font-bold mb-2 flex items-center uppercase">
          <span className="text-red-600 mr-2 select-none normal-case">|</span>
          NOTIFICATIONS <span className="text-red-600 mx-2 font-bold normal-case">/</span> <span className="normal-case text-2xl font-bold text-slate-700">通知</span>
        </h1>
        <p className="text-xs font-medium text-slate-400 uppercase tracking-wider pl-4">Your order updates and alerts</p>
      </div>

      {/* Card Wrapper Modern Rounded-2xl */}
      <Card className="border-slate-200/60 shadow-sm rounded-2xl bg-white overflow-hidden">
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
    </div>
  );
}