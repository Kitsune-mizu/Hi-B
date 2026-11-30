"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { EmptyAccentCard } from "@/components/ui/empty-accent-card";
import { ShoppingBag } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { ChevronRight, History } from "lucide-react";
import { formatPrice } from "@/lib/format";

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
    pending: "bg-amber-50/60 text-amber-600 hover:bg-amber-50/60 border-amber-100",
    processing: "bg-blue-50/60 text-blue-600 hover:bg-blue-50/60 border-blue-100",
    confirmed: "bg-indigo-50/60 text-indigo-600 hover:bg-indigo-50/60 border-indigo-100",
    preparing: "bg-purple-50/60 text-purple-600 hover:bg-purple-50/60 border-purple-100",
    shipped: "bg-cyan-50/60 text-cyan-600 hover:bg-cyan-50/60 border-cyan-100",
    delivered: "bg-emerald-50/60 text-emerald-600 hover:bg-emerald-50/60 border-emerald-100",
    cancelled: "bg-rose-50/60 text-rose-600 hover:bg-rose-50/60 border-rose-100",
    canceled_request: "bg-orange-50/60 text-orange-600 hover:bg-orange-50/60 border-orange-100",
  };

  return (
    /* PEMBARUAN: Ditambahkan rounded-2xl kontemporer */
    <Card className="shadow-sm border-slate-200/60 rounded-2xl bg-white overflow-hidden">
      <CardHeader className="bg-slate-50/50 border-b border-slate-100 pb-3">
        {/* PEMBARUAN: Standardisasi judul TEXT UPPERCASE / text jepang */}
        <CardTitle className="text-xs font-black text-slate-900 tracking-tight flex items-center uppercase">
          <History className="h-4 w-4 text-slate-400 mr-1.5 shrink-0" />
          RECENT ORDERS <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">最近の注文</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        {error && <div className="p-4 text-xs font-bold uppercase tracking-wider text-red-600">{error}</div>}
        <div className="divide-y divide-slate-100">
          {isLoading ? (
            Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center justify-between p-4.5">
                <div className="space-y-2">
                  <Skeleton className="h-4 w-28 rounded-md" />
                  <Skeleton className="h-3 w-20 rounded" />
                </div>
                <div className="flex items-center gap-3">
                  <div className="space-y-1.5 flex flex-col items-end">
                    <Skeleton className="h-4 w-16 rounded" />
                    <Skeleton className="h-4 w-14 rounded-md" />
                  </div>
                  <Skeleton className="h-4 w-4 rounded-full" />
                </div>
              </div>
            ))
          ) : orders.length > 0 ? (
            orders.map((order) => (
              <Link 
                key={order.id} 
                href={`/admin/orders`}
                className="flex items-center justify-between p-4.5 hover:bg-slate-50/60 transition-all duration-200 group"
              >
                <div className="flex flex-col gap-0.5">
                  {/* PEMBARUAN: Font-mono untuk tampilan format kode ID order */}
                  <span className="font-mono font-bold text-sm text-slate-900 group-hover:text-red-600 transition-colors">
                    Order #{order.id.slice(0, 8).toUpperCase()}
                  </span>
                  <span className="text-xs text-slate-400 font-medium uppercase tracking-wide">
                    {order.user_name || "Guest User"}
                  </span>
                </div>
                
                <div className="flex items-center gap-4">
                  <div className="text-right space-y-1">
                    <p className="text-sm font-bold font-mono text-slate-900 leading-none">
                      {formatPrice(order.total_price)}
                    </p>
                    <Badge
                      variant="outline"
                      className={`text-[9px] font-black uppercase tracking-wider border rounded px-1.5 py-0.5 shadow-none select-none ${statusColors[order.status] || "bg-slate-100"}`}
                    >
                      {order.status.replace("_", " ")}
                    </Badge>
                  </div>
                  <ChevronRight className="h-4 w-4 text-slate-400 group-hover:text-slate-900 group-hover:translate-x-0.5 transition-all" />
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
                kanjiWatermark="注" embedded
                compact
              />
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}