"use client";

import { RealtimeOrdersTable } from "@/components/admin/realtime-orders-table";

export default function AdminOrdersPage() {
  return (
    <div className="space-y-6 p-6">
      {/* Title Header - Format disesuaikan ke | TEXT UPPERCASE / text jepang */}
      <div>
        <h1 className="font-heading text-3xl font-bold mb-2 flex items-center uppercase tracking-tight">
          <span className="text-red-600 mr-2 select-none normal-case">|</span>
          ORDERS <span className="text-red-600 mx-2 font-bold normal-case">/</span> <span className="normal-case text-2xl font-bold text-slate-700">注文管理中心</span>
        </h1>
        <p className="text-xs font-medium text-slate-400 uppercase tracking-wider pl-4">
          Manage customer orders with real-time synchronized live updates
        </p>
      </div>

      {/* Real-time Orders Table */}
      <RealtimeOrdersTable />
    </div>
  );
}