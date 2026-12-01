"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Audiowide } from "next/font/google";
import { EmptyAccentCard } from "@/components/ui/empty-accent-card";
import { ShoppingBag, ChevronRight, History } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { formatPrice } from "@/lib/format";

const audiowide = Audiowide({
  weight: "400",
  subsets: ["latin"],
});

interface RecentOrder {
  id: string;
  total_price: number;
  status: string;
  created_at: string;
  user_name: string | null;
}

export function RecentOrders() {
  const [orders, setOrders] = useState<RecentOrder[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchOrders = async () => {
      try {
        setIsLoading(true);
        const response = await fetch("/api/admin/dashboard/recent-orders");
        if (!response.ok) throw new Error("Failed to fetch orders");
        const data = await response.json();
        setOrders(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unknown error");
      } finally {
        setIsLoading(false);
      }
    };

    fetchOrders();
  }, []);

  const statusColors: Record<string, string> = {
    pending: "bg-amber-50 text-amber-700 hover:bg-amber-50 border-amber-200",
    processing: "bg-blue-50 text-blue-700 hover:bg-blue-50 border-blue-200",
    confirmed: "bg-indigo-50 text-indigo-700 hover:bg-indigo-50 border-indigo-200",
    preparing: "bg-purple-50 text-purple-700 hover:bg-purple-50 border-purple-200",
    shipped: "bg-cyan-50 text-cyan-700 hover:bg-cyan-50 border-cyan-200",
    delivered: "bg-emerald-50 text-emerald-700 hover:bg-emerald-50 border-emerald-200",
    cancelled: "bg-red-50 text-red-600 hover:bg-red-50 border-red-200",
    canceled_request: "bg-orange-50 text-orange-700 hover:bg-orange-50 border-orange-200",
  };

  return (
    <Card className="relative shadow-2xs border-slate-200/90 rounded-none bg-white/95 overflow-hidden">
      {/* Top Red Tactical Notch */}
      <span className="absolute top-0 left-0 h-[3px] w-16 bg-red-600" />

      <CardHeader className="bg-slate-50/70 border-b border-slate-200/80 pb-3 pt-4 px-5 flex flex-row items-center justify-between">
        <CardTitle className="text-xs font-black text-slate-950 tracking-wider flex items-center uppercase">
          <span
            className={`${audiowide.className} bg-slate-950 text-[#FFE600] text-[9px] px-1.5 py-0.5 mr-2.5`}
          >
            LOG
          </span>
          <History className="h-4 w-4 text-red-600 mr-2 shrink-0" />
          RECENT ORDERS
          <span className="text-red-600 mx-2 font-bold normal-case">/</span>
          <span className="normal-case font-bold text-slate-500">最近の注文</span>
        </CardTitle>

        <Link
          href="/admin/orders"
          className="font-mono text-[10px] font-bold tracking-[0.2em] text-slate-500 hover:text-red-600 uppercase transition-colors flex items-center gap-1"
        >
          <span>ALL DISPATCH</span>
          <ChevronRight className="h-3.5 w-3.5" />
        </Link>
      </CardHeader>

      <CardContent className="p-0">
        {error && (
          <div className="p-4 font-mono text-xs font-bold uppercase tracking-wider text-red-600">
            SYS.ERR // {error}
          </div>
        )}
        <div className="divide-y divide-slate-200/70">
          {isLoading ? (
            Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center justify-between p-4.5">
                <div className="space-y-2">
                  <Skeleton className="h-4 w-28 rounded-none" />
                  <Skeleton className="h-3 w-20 rounded-none" />
                </div>
                <div className="flex items-center gap-3">
                  <div className="space-y-1.5 flex flex-col items-end">
                    <Skeleton className="h-4 w-16 rounded-none" />
                    <Skeleton className="h-4 w-14 rounded-none" />
                  </div>
                  <Skeleton className="h-4 w-4 rounded-none" />
                </div>
              </div>
            ))
          ) : orders.length > 0 ? (
            orders.map((order, idx) => (
              <Link
                key={order.id}
                href="/admin/orders"
                className="flex items-center justify-between px-5 py-4 hover:bg-slate-50/90 transition-all duration-200 group relative"
              >
                {/* Hover Left Red Indicator */}
                <span className="absolute left-0 top-0 bottom-0 w-0.5 bg-red-600 opacity-0 group-hover:opacity-100 transition-opacity" />

                <div className="flex items-center gap-3.5">
                  <span className="font-mono text-[10px] font-bold text-slate-400 group-hover:text-red-600 transition-colors">
                    #{String(idx + 1).padStart(2, "0")}
                  </span>
                  <div className="flex flex-col gap-0.5">
                    <span className="font-mono font-bold text-sm text-slate-950 group-hover:text-red-600 transition-colors">
                      ORD // #{order.id.slice(0, 8).toUpperCase()}
                    </span>
                    <span className="text-[11px] font-mono text-slate-500 uppercase tracking-wider">
                      {order.user_name || "GUEST EXPLORER"}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right space-y-1">
                    <p className="text-sm font-black font-mono text-slate-950 leading-none">
                      {formatPrice(order.total_price)}
                    </p>
                    <Badge
                      variant="outline"
                      className={`text-[9px] font-mono font-black uppercase tracking-wider border rounded-none px-2 py-0.5 shadow-none select-none ${
                        statusColors[order.status] || "bg-slate-100"
                      }`}
                    >
                      {order.status.replace("_", " ")}
                    </Badge>
                  </div>
                  <ChevronRight className="h-4 w-4 text-slate-400 group-hover:text-red-600 group-hover:translate-x-1 transition-all" />
                </div>
              </Link>
            ))
          ) : (
            <div className="p-5">
              <EmptyAccentCard
                icon={<ShoppingBag className="h-5 w-5" />}
                title="No Recent Orders"
                japaneseTitle="最近の注文なし"
                japaneseSubtitle="新しい注文履歴はありません"
                description="Incoming customer orders will appear here automatically."
                kanjiWatermark="注"
                embedded
                compact
              />
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}