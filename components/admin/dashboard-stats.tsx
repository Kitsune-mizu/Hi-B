"use client";

import { useEffect, useState } from "react";
import { audiowide } from "@/lib/fonts";
import { m } from "motion/react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Package, ShoppingCart, TrendingUp, AlertCircle, XCircle, ShieldAlert } from "lucide-react";
import { formatPrice } from "@/lib/format";

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

interface DashboardStats {
  productsCount: number;
  ordersCount: number;
  cancelledOrdersCount: number;
  cancelledByAdminCount?: number;
  totalRevenue: number;
  lowStockCount: number;
}

export function DashboardStats() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        setIsLoading(true);
        const response = await fetch("/api/admin/dashboard/stats");
        if (!response.ok) throw new Error("Failed to fetch stats");
        const data = await response.json();
        setStats(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unknown error");
      } finally {
        setIsLoading(false);
      }
    };
    fetchStats();
  }, []);

  if (error) {
    return (
      <div className="p-4 bg-red-50 text-red-600 border border-red-200 font-mono text-xs font-bold uppercase tracking-wider">
        SYS.ERR // {error}
      </div>
    );
  }

  const statCards = [
    { node: "01", tag: "CATALOG // 製品", title: "Total Products", value: stats?.productsCount || 0, subtitle: "Active products in catalog", kanji: "品", icon: Package, accent: "text-slate-900", badgeBg: "bg-slate-100 text-slate-700 border-slate-200" },
    { node: "02", tag: "DISPATCH // 注文", title: "Total Orders", value: stats?.ordersCount || 0, subtitle: "All incoming orders", kanji: "注", icon: ShoppingCart, accent: "text-slate-900", badgeBg: "bg-slate-100 text-slate-700 border-slate-200" },
    { node: "03", tag: "REVENUE // 収益", title: "Total Revenue", value: formatPrice(stats?.totalRevenue || 0), subtitle: "From completed orders", kanji: "収", icon: TrendingUp, accent: "text-slate-950", badgeBg: "bg-[#FFE600] text-black border-[#FFE600]" },
    { node: "04", tag: "ABORT.USR // 取消", title: "Cancelled by Customer", value: stats?.cancelledOrdersCount || 0, subtitle: "Requested by users", kanji: "客", icon: XCircle, accent: "text-orange-600", badgeBg: "bg-orange-50 text-orange-600 border-orange-200" },
    { node: "05", tag: "ABORT.ADM // 却下", title: "Cancelled by Admin", value: stats?.cancelledByAdminCount || 0, subtitle: "Manually rejected/cancelled", kanji: "拒", icon: ShieldAlert, accent: "text-red-600", badgeBg: "bg-red-50 text-red-600 border-red-200" },
    { node: "06", tag: "STOCK.LOW // 警告", title: "Low Stock Alert", value: stats?.lowStockCount || 0, subtitle: "Items that need restock", kanji: "庫", icon: AlertCircle, accent: "text-amber-600", badgeBg: "bg-amber-50 text-amber-700 border-amber-200" },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {statCards.map((item, idx) => {
        const Icon = item.icon;
        return (
          <m.div
            key={item.node}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, delay: idx * 0.045, ease: EASE_OUT_EXPO }}
          >
            <Card className="group relative border-slate-200/90 rounded-[8px] bg-white/95 shadow-2xs overflow-hidden transition-all duration-300 hover:border-slate-400 hover:shadow-md h-full">
              <span className="absolute top-0 left-0 h-[2.5px] w-10 bg-red-600 transition-all duration-300 group-hover:w-16" />
              <span className="absolute bottom-1.5 right-2 font-mono text-[10px] font-bold text-slate-300 group-hover:text-red-600/70 transition-colors select-none">+</span>
              <span aria-hidden="true" className="pointer-events-none select-none absolute -bottom-3 right-3 text-7xl font-black text-slate-100/90 group-hover:text-slate-200/70 transition-colors leading-none">
                {item.kanji}
              </span>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 pt-4 px-5 bg-slate-50/60 border-b border-slate-100 relative z-10">
                <div className="space-y-0.5">
                  <p className="font-mono text-[9px] tracking-[0.22em] text-slate-400 uppercase">{item.tag}</p>
                  <CardTitle className="text-[11px] font-black text-slate-900 uppercase tracking-wider">{item.title}</CardTitle>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`${audiowide.className} h-8 w-8 inline-flex items-center justify-center rounded-[6px] text-[10px] leading-none border ${item.badgeBg}`}>{item.node}</span>
                  <div className="h-8 w-8 inline-flex items-center justify-center rounded-[6px] bg-white border border-slate-200/80 group-hover:border-red-600/40 transition-colors">
                    <Icon className={`h-4 w-4 ${item.accent}`} />
                  </div>
                </div>
              </CardHeader>
              <CardContent className="pt-4 pb-5 px-5 relative z-10">
                {isLoading ? (
                  <>
                    <Skeleton className="h-8 w-20 mb-2 rounded-[8px]" />
                    <Skeleton className="h-3 w-28 rounded-[8px]" />
                  </>
                ) : (
                  <>
                    <div className="text-2xl sm:text-3xl font-black font-mono tracking-tight text-slate-950">{item.value}</div>
                    <p className="text-[11px] font-mono text-slate-500 mt-1 uppercase tracking-wide">{item.subtitle}</p>
                  </>
                )}
              </CardContent>
            </Card>
          </m.div>
        );
      })}
    </div>
  );
}
