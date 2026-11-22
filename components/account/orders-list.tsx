"use client";

import Link from "next/link";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate, formatPrice } from "@/lib/format";
import { Package, ChevronRight } from "lucide-react";
import type { OrderWithItems } from "@/lib/types";
import { cn } from "@/lib/utils";

interface OrdersListProps {
  orders: OrderWithItems[];
}

const statusColors: Record<string, string> = {
  pending: "bg-amber-500/10 text-amber-600 border-amber-500/20",
  processing: "bg-orange-500/10 text-orange-600 border-orange-500/20",
  confirmed: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  preparing: "bg-purple-500/10 text-purple-600 border-purple-500/20",
  shipped: "bg-cyan-500/10 text-cyan-600 border-cyan-500/20",
  delivered: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20",
  cancelled: "bg-red-500/10 text-red-600 border-red-500/20",
};

const statusJapanese: Record<string, string> = {
  pending: "保留中",
  processing: "処理中",
  confirmed: "確認済",
  preparing: "ご準備中",
  shipped: "発送済み",
  delivered: "配達完了",
  cancelled: "キャンセル",
};

const statuses = [
  { value: "all", label: "All Orders" },
  { value: "processing", label: "Processing" },
  { value: "confirmed", label: "Confirmed" },
  { value: "shipped", label: "Shipped" },
  { value: "delivered", label: "Delivered" },
  { value: "cancelled", label: "Cancelled" },
];

export function OrdersList({ orders }: OrdersListProps) {
  const [activeStatus, setActiveStatus] = useState("all"); 

  const filteredOrders =
    activeStatus === "all"
      ? orders
      : orders.filter((order) => order.status === activeStatus);

  return (
    <div>
      {/* Title Header - Format diubah ke | TEXT UPPERCASE / text jepang */}
      <h1 className="font-heading text-3xl font-bold mb-8 flex items-center uppercase">
        <span className="text-red-600 mr-2 select-none normal-case">|</span>
        MY ORDERS <span className="text-red-600 mx-2 font-bold normal-case">/</span> <span className="normal-case text-2xl font-bold text-slate-700">注文履歴</span>
      </h1>

      {/* Status Tabs - Gaya premium minimalis */}
      <div className="mb-8 flex flex-wrap gap-2">
        {statuses.map((status) => {
          const isActive = activeStatus === status.value;
          const count = status.value === "all" ? orders.length : orders.filter((o) => o.status === status.value).length;
          
          return (
            <Button
              key={status.value}
              variant={isActive ? "default" : "outline"}
              onClick={() => setActiveStatus(status.value)}
              className={cn(
                "h-9 rounded-xl text-xs font-bold transition-all px-4 shadow-none",
                isActive 
                  ? "bg-slate-900 text-white hover:bg-slate-800" 
                  : "border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-900"
              )}
            >
              {status.label}
              <span className={cn(
                "ml-1.5 text-[10px] font-mono font-bold px-1.5 py-0.5 rounded",
                isActive ? "bg-white/20 text-white" : "bg-slate-100 text-slate-400"
              )}>
                {count}
              </span>
            </Button>
          );
        })}
      </div>

      {filteredOrders && filteredOrders.length > 0 ? (
        <div className="space-y-4">
          {filteredOrders.map((order) => (
            <Link key={order.id} href={`/account/orders/${order.id}`} className="block group">
              <Card className="border-slate-200/60 shadow-sm rounded-2xl bg-white overflow-hidden transition-all duration-300 hover:shadow-md hover:border-slate-300 cursor-pointer">
                <CardHeader className="pb-3 pt-5 px-5">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm font-black text-slate-800 font-mono tracking-tight group-hover:text-slate-600 transition-colors">
                      #{order.order_number || `ORD-${order.id.slice(0, 8).toUpperCase()}`}
                    </CardTitle>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant="outline"
                        className={cn(
                          "rounded-lg border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                          statusColors[order.status]
                        )}
                      >
                        {order.status} <span className="mx-1 font-normal opacity-50">/</span> {statusJapanese[order.status]}
                      </Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="pb-5 px-5">
                  <div className="flex items-center justify-between pt-2 border-t border-dashed border-slate-100">
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-slate-400">
                        {formatDate(order.created_at)}
                      </p>
                      <div className="flex items-center gap-2">
                        <p className="text-base font-black text-red-600 tracking-tight">
                          {formatPrice(order.total_price)}
                        </p>
                        <span className="text-[10px] font-bold text-slate-400 bg-slate-50 border border-slate-100 rounded px-1.5 py-0.5">
                          {order.order_items?.length || 0} ITEM(S)
                        </span>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-slate-400 transition-transform duration-300 group-hover:translate-x-1 shrink-0" />
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      ) : (
        <Card className="text-center py-16 border-slate-200/60 shadow-sm rounded-2xl bg-white">
          <CardContent className="flex flex-col items-center justify-center p-6">
            <div className="rounded-2xl bg-slate-50 border border-slate-100 p-4 mb-4 shadow-none">
              <Package className="h-6 w-6 text-slate-400" />
            </div>
            <h3 className="font-bold text-sm text-slate-900 mb-1 uppercase tracking-wide">
              {activeStatus === "all" ? (
                <>
                  No orders yet <span className="text-red-600 font-normal">/</span>{" "}
                  <span className="font-bold text-slate-400 text-xs normal-case">
                    注文履歴はありません
                  </span>
                </>
              ) : (
                <>
                  No orders found <span className="text-red-600 font-normal">/</span>{" "}
                  <span className="font-medium text-slate-400 text-xs normal-case">
                    該当する注文が見つかりません
                  </span>
                </>
              )}
            </h3>
            <p className="text-xs font-medium text-slate-400 mb-5 max-w-xs leading-relaxed">
              {activeStatus === "all"
                ? "Looks like you haven't started your journey yet. Start browsing now!"
                : "Try changing your selection filter to discover other orders history."}
            </p>
            {activeStatus === "all" && (
              <Button asChild className="bg-slate-900 text-white hover:bg-slate-800 h-9 px-5 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors shadow-sm">
                <Link href="/products">Browse Products</Link>
              </Button>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}