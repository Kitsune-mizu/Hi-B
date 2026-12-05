"use client";

import Link from "next/link";
import { useState } from "react";
import { m } from "motion/react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate, formatPrice } from "@/lib/format";
import { Package, ChevronRight } from "lucide-react";
import type { OrderWithItems } from "@/lib/types";
import { cn } from "@/lib/utils";
import { EmptyAccentCard } from "@/components/ui/empty-accent-card";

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
      <div className="mb-6 sm:mb-8">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <span className="h-0.5 w-6 rounded-full bg-red-600" />
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.25em] text-slate-400">
            ORDER-ARCHIVE // HISTORY
          </span>
          <span className="inline-flex items-center gap-1 rounded bg-[#FFE600] px-1.5 py-0.5 font-mono text-[9px] font-black uppercase tracking-wider text-slate-950 shadow-xs">
            LOGS
          </span>
        </div>
        <h1 className="flex flex-wrap items-baseline gap-y-1 font-heading text-2xl font-bold uppercase sm:text-3xl">
          <span className="mr-2 select-none normal-case text-red-600">|</span>
          <span>MY ORDERS</span>
          <span className="mx-2 font-bold normal-case text-red-600">/</span>
          <span className="text-lg font-bold normal-case text-slate-700 sm:text-2xl">
            注文履歴
          </span>
        </h1>
      </div>

      {/* Status Tabs - Pill rounded-full & responsive */}
      <div className="mb-6 flex flex-wrap gap-2 sm:mb-8">
        {statuses.map((status) => {
          const isActive = activeStatus === status.value;
          const count = status.value === "all" ? orders.length : orders.filter((o) => o.status === status.value).length;

          return (
            <Button
              key={status.value}
              variant={isActive ? "default" : "outline"}
              onClick={() => setActiveStatus(status.value)}
              className={cn(
                "h-9 rounded-full text-xs font-bold transition-all px-4 shadow-none",
                isActive
                  ? "bg-slate-950 text-white hover:bg-slate-800 hover:text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-100 hover:text-slate-950"
              )}
            >
              {isActive && (
                <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-[#FFE600] shrink-0" />
              )}
              {status.label}
              <span className={cn(
                "ml-1.5 text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-full",
                isActive ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
              )}>
                {count}
              </span>
            </Button>
          );
        })}
      </div>

      {filteredOrders && filteredOrders.length > 0 ? (
        <div className="space-y-4">
          {filteredOrders.map((order, index) => (
            <m.div
              key={order.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.35,
                delay: Math.min(index * 0.04, 0.24),
                ease: [0.22, 1, 0.36, 1],
              }}
            >
            <Link href={`/account/orders/${order.id}`} className="block group">
              <Card className="relative border-slate-200/60 shadow-sm rounded-2xl bg-white overflow-hidden transition-all duration-300 hover:shadow-md hover:border-slate-300 cursor-pointer">
                <span
                  aria-hidden="true"
                  className="pointer-events-none select-none absolute bottom-2 right-2 h-2 w-2 border-b-[1.5px] border-r-[1.5px] border-slate-300/80 transition-colors duration-300 group-hover:border-red-500/70"
                />
                <CardHeader className="pb-3 pt-5 px-4 sm:px-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle className="text-sm font-black text-slate-800 font-mono tracking-tight group-hover:text-slate-950 transition-colors">
                      #{order.order_number || `ORD-${order.id.slice(0, 8).toUpperCase()}`}
                    </CardTitle>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant="outline"
                        className={cn(
                          "rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                          statusColors[order.status]
                        )}
                      >
                        {order.status} <span className="mx-1 font-normal opacity-50">/</span> {statusJapanese[order.status]}
                      </Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="pb-5 px-4 sm:px-5">
                  <div className="flex items-center justify-between gap-3 pt-2 border-t border-dashed border-slate-100">
                    <div className="space-y-1 min-w-0">
                      <p className="text-xs font-medium text-slate-400">
                        {formatDate(order.created_at)}
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-base font-black text-red-600 tracking-tight">
                          {formatPrice(order.total_price)}
                        </p>
                        <span className="text-[10px] font-bold text-slate-500 bg-slate-50 border border-slate-100 rounded-full px-2 py-0.5">
                          {order.order_items?.length || 0} ITEM(S)
                        </span>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-slate-400 transition-transform duration-300 group-hover:translate-x-1 shrink-0" />
                  </div>
                </CardContent>
              </Card>
            </Link>
            </m.div>
          ))}
        </div>
      ) : (
        <EmptyAccentCard
          icon={<Package className="h-5 w-5" />}
          title={activeStatus === "all" ? "No Orders Yet" : "No Orders Found"}
          japaneseTitle={
            activeStatus === "all"
              ? "注文履歴なし"
              : "注文未検出"
          }
          japaneseSubtitle={
            activeStatus === "all"
              ? "まだ注文履歴がありません"
              : "該当する注文が見つかりません"
          }
          description={
            activeStatus === "all"
              ? "Looks like you haven't started your journey yet. Start browsing now!"
              : "Try changing your selection filter to discover other order history."
          }
          kanjiWatermark="注"
          action={
            activeStatus === "all" ? (
              <Button
                asChild
                variant="outline"
                className="h-9 rounded-full border-slate-200 bg-white px-5 text-xs font-bold uppercase tracking-wider text-slate-800 hover:border-slate-300 hover:bg-slate-100 hover:text-slate-950 shadow-2xs transition-colors"
              >
                <Link href="/products">Browse Products</Link>
              </Button>
            ) : undefined
          }
        />
      )}
    </div>
  );
}