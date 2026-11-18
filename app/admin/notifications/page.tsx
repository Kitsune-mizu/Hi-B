"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Bell } from "lucide-react";
import { NotificationsList } from "@/components/notifications/notifications-list";

export default function AdminNotificationsPage() {
  return (
    <div className="space-y-6 p-4 sm:p-6 max-w-7xl mx-auto select-none">
      {/* Header */}
      <div>
        {/* PEMBARUAN: Judul utama disesuaikan menggunakan format | TEXT UPPERCASE / text jepang */}
        <h1 className="font-heading text-3xl font-bold flex items-center uppercase tracking-tight text-slate-900 leading-none">
          <span className="text-red-600 mr-2 select-none normal-case">|</span>
          NOTIFICATIONS <span className="text-red-600 mx-2 font-bold normal-case">/</span> <span className="normal-case text-2xl font-bold text-slate-700">通知センター</span>
        </h1>
        <p className="text-xs font-medium text-slate-400 uppercase tracking-wider pl-4 mt-2">
          System and store operational alerts
        </p>
      </div>

      {/* Main Container */}
      {/* PEMBARUAN: Ditambahkan border-slate-200/60 & kontainer rounded-2xl */}
      <Card className="shadow-sm border-slate-200/60 rounded-2xl overflow-hidden bg-white">
        <CardHeader className="bg-slate-50/50 border-b border-slate-100 pb-3">
          {/* PEMBARUAN: CardTitle disesuaikan format TEXT UPPERCASE / text jepang */}
          <CardTitle className="text-xs font-black text-slate-900 tracking-tight flex items-center uppercase">
            <Bell className="h-4 w-4 text-slate-400 mr-1.5 shrink-0" /> NOTIFICATION CENTER <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">通知履歴</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4 sm:p-6 bg-white">
          <NotificationsList />
        </CardContent>
      </Card>
    </div>
  );
}