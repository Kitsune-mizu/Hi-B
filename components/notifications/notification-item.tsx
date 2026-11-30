"use client";

import { Notification } from "@/lib/types";
import { m } from "motion/react";
import { Button } from "@/components/ui/button";
import {
  Trash2, Check, ChevronRight, ShoppingBag,
  XCircle, AlertCircle, RefreshCw, ClipboardCheck,
  Truck, PackageCheck, Bell, Eye
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import Link from "next/link";
import { cn } from "@/lib/utils";

interface NotificationItemProps {
  notification: Notification;
  userRole?: string;
  onMarkAsRead: (id: string, isRead: boolean) => void;
  onDelete: (id: string) => void;
}

export function NotificationItem({
  notification,
  userRole = "customer",
  onMarkAsRead,
  onDelete,
}: NotificationItemProps) {

  const getNotificationConfig = (type: string, role: string) => {
    if (role === "admin") {
      switch (type) {
        case "new_order":
          return {
            icon: ShoppingBag,
            color: "bg-blue-50/50 border-blue-100/60 text-blue-600",
            label: "New Order",
            japanese: "新規注文",
          };
        case "order_cancelled":
          return {
            icon: XCircle,
            color: "bg-red-50/50 border-red-100/60 text-red-600",
            label: "Order Cancelled",
            japanese: "注文キャンセル",
          };
        case "low_stock":
          return {
            icon: AlertCircle,
            color: "bg-amber-50/50 border-amber-100/60 text-amber-600",
            label: "Low Stock Alert",
            japanese: "在庫少",
          };
        case "product_update":
          return {
            icon: RefreshCw,
            color: "bg-emerald-50/50 border-emerald-100/60 text-emerald-600",
            label: "Product Updated",
            japanese: "商品更新",
          };
        default:
          return {
            icon: Bell,
            color: "bg-slate-50 text-slate-500 border-slate-100",
            label: "Notification",
            japanese: "通知",
          };
      }
    }

    switch (type) {
      case "order_confirmed":
        return {
          icon: ClipboardCheck,
          color: "bg-emerald-50/50 border-emerald-100/60 text-emerald-600",
          label: "Order Confirmed",
          japanese: "注文確認完了",
        };
      case "order_preparing":
        return {
          icon: RefreshCw,
          color: "bg-blue-50/50 border-blue-100/60 text-blue-600",
          label: "Order Preparing",
          japanese: "ご準備中",
        };
      case "order_shipped":
        return {
          icon: Truck,
          color: "bg-purple-50/50 border-purple-100/60 text-purple-600",
          label: "Order Shipped",
          japanese: "発送済み",
        };
      case "order_delivered":
        return {
          icon: PackageCheck,
          color: "bg-emerald-50/50 border-emerald-100/60 text-emerald-600",
          label: "Order Delivered",
          japanese: "配達完了",
        };
      default:
        return {
          icon: Bell,
          color: "bg-slate-50 text-slate-500 border-slate-100",
          label: "Notification",
          japanese: "通知",
        };
    }
  };

  const config = getNotificationConfig(notification.type || "general", userRole);
  const DynamicIcon = config.icon;

  const timeAgo = (() => {
    try {
      return formatDistanceToNow(new Date(notification.created_at), { addSuffix: true });
    } catch {
      return "just now";
    }
  })();

  return (
    <m.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: 16 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        "group relative overflow-hidden p-4 sm:p-5 rounded-2xl border bg-white/95 transition-all duration-300 hover:border-slate-300 hover:shadow-md",
        notification.read_status
          ? "bg-slate-50/50 border-slate-100 opacity-70 shadow-none hover:opacity-100 hover:shadow-md"
          : "border-slate-200/80 border-l-2 border-l-red-600 shadow-sm"
      )}
    >

      {/* Subtle Corner Tech Lines */}
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none select-none absolute top-2 right-2.5 h-[1.5px] transition-all duration-300 z-10",
          notification.read_status
            ? "w-2.5 bg-slate-300/70"
            : "w-3.5 bg-red-600/75 group-hover:w-5"
        )}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none select-none absolute bottom-2 right-2 h-2 w-2 border-b-[1.5px] border-r-[1.5px] border-slate-300/70 transition-colors duration-300 group-hover:border-red-500/70 z-10"
      />

      <div className="relative z-10 flex items-start justify-between gap-4">
        <div className="flex items-start gap-3.5 flex-1 min-w-0">
          <div className={cn("p-2.5 rounded-xl border shrink-0 hidden sm:flex items-center justify-center", config.color)}>
            <DynamicIcon className="h-4 w-4" />
          </div>

          <div className="flex-1 min-w-0 space-y-1">
            <div className="flex items-center flex-wrap gap-2 leading-none">
              <p className="font-bold text-sm text-slate-900 tracking-tight">{config.label}</p>

              {!notification.read_status && (
                <span className="h-1.5 w-1.5 rounded-full bg-[#FFE600] ring-1 ring-slate-900/25 shrink-0 animate-pulse" />
              )}

              <span className="text-slate-300 text-xs hidden sm:inline-block">/</span>

              <span className="text-[10px] text-slate-400 font-bold tracking-wider uppercase select-none">
                {config.japanese}
              </span>
            </div>

            <p className="text-xs font-medium text-slate-600 leading-relaxed break-words line-clamp-2">
              {notification.message}
            </p>

            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide pt-0.5">
              {timeAgo}
            </p>

            {notification.link && (
              <div className="pt-1">
                <Link href={notification.link} className="inline-block">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="p-0 h-auto text-[11px] font-bold uppercase tracking-wider text-slate-800 hover:text-red-600 hover:bg-transparent inline-flex items-center gap-0.5 group/link transition-colors"
                  >
                    View Details
                    <ChevronRight className="h-3 w-3 transition-transform group-hover/link:translate-x-0.5" />
                  </Button>
                </Link>
              </div>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 self-start sm:self-center">
          {!notification.read_status ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onMarkAsRead(notification.id, !!notification.read_status)}
              className="h-8 w-8 p-0 rounded-xl border border-slate-200 text-slate-400 hover:bg-slate-900 hover:text-white hover:border-slate-900 shadow-none transition-all"
              title="Mark as read"
            >
              <Eye className="h-3.5 w-3.5" />
            </Button>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onMarkAsRead(notification.id, !!notification.read_status)}
              className="h-8 w-8 p-0 rounded-xl border border-emerald-100 bg-emerald-50 text-emerald-600 hover:bg-slate-900 hover:text-white hover:border-slate-900 shadow-none transition-all"
              title="Mark as unread"
            >
              <Check className="h-3.5 w-3.5" />
            </Button>
          )}

          <Button
            variant="ghost"
            size="sm"
            onClick={() => onDelete(notification.id)}
            className="h-8 w-8 p-0 rounded-xl border border-slate-200 text-slate-400 hover:border-red-200 hover:bg-red-50/40 hover:text-red-600 shadow-none transition-colors"
            title="Delete notification"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </m.div>
  );
}