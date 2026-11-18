"use client";

import { Suspense } from "react";
import { DashboardStats } from "@/components/admin/dashboard-stats";
import { RecentOrders } from "@/components/admin/recent-orders";
import { LowStockAlerts } from "@/components/admin/low-stock-alerts";
import { Loader2 } from "lucide-react";

export default function AdminDashboard() {
  return (
    <div className="space-y-8 p-6">
      {/* Title Header - Format disesuaikan ke | TEXT UPPERCASE / text jepang */}
      <div>
        <h1 className="font-heading text-3xl font-bold mb-2 flex items-center uppercase">
          <span className="text-red-600 mr-2 select-none normal-case">|</span>
          DASHBOARD <span className="text-red-600 mx-2 font-bold normal-case">/</span> <span className="normal-case text-2xl font-bold text-slate-700">ダッシュボード</span>
        </h1>
        <p className="text-xs font-medium text-slate-400 uppercase tracking-wider pl-4">
          Welcome back! Here&apos;s your premium store overview data.
        </p>
      </div>

      <Suspense fallback={
        <div className="flex flex-col items-center justify-center p-16 bg-white border border-slate-100 rounded-2xl shadow-sm min-h-[300px]">
          <Loader2 className="h-6 w-6 animate-spin text-slate-400 mb-2" />
          <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Loading Store Overview...</p>
        </div>
      }>
        <div className="space-y-6">
          {/* Stats Grid */}
          <DashboardStats />

          {/* Low Stock Alert - Diposisikan di atas order atau tetap fleksibel */}
          <LowStockAlerts />

          {/* Recent Orders */}
          <RecentOrders />
        </div>
      </Suspense>
    </div>
  );
}