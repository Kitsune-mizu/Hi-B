"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  Users,
  Bell,
  BarChart3,
  Settings,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useNotificationsSync } from "@/lib/hooks/use-notifications-sync";
import { createClient } from "@/lib/supabase/client";

const navItems = [
  { icon: LayoutDashboard, label: "Dashboard", jp: "管理画面", href: "/admin/dashboard" },
  { icon: Package, label: "Products", jp: "製品", href: "/admin/products" },
  { icon: ShoppingCart, label: "Orders", jp: "注文", href: "/admin/orders" },
  { icon: Users, label: "Customers", jp: "顧客", href: "/admin/customers" },
  { icon: Bell, label: "Notifications", jp: "通知", href: "/admin/notifications" },
  { icon: BarChart3, label: "Analytics", jp: "分析", href: "/admin/analytics" },
  { icon: Settings, label: "Settings", jp: "設定", href: "/admin/settings" },
];

export function AdminSidebar() {
  const pathname = usePathname();
  const [cancelledCount, setCancelledCount] = useState<number | null>(null);
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState<number | null>(null);
  const { subscribe } = useNotificationsSync();

  useEffect(() => {
    let mounted = true;
    const fetchStats = async () => {
      try {
        const response = await fetch("/api/admin/dashboard/stats");
        if (!response.ok) return;
        const data = await response.json();
        if (!mounted) return;
        setCancelledCount(data.cancelledOrdersCount || 0);
        setUnreadNotificationsCount(data.unreadNotificationsCount || 0);
      } catch (error) {
        console.error("Failed to fetch admin dashboard stats:", error);
      }
    };
    fetchStats();
    return () => { mounted = false; };
  }, []);

  // Listen for notification sync events to update unread count
  useEffect(() => {
    const unsubscribe = subscribe((event) => {
      if (event.type === 'mark-all-read' || event.type === 'clear-all') {
        // Refresh unread count when all notifications are marked as read or cleared
        const supabase = createClient();
        supabase.auth.getUser().then(({ data: { user } }) => {
          if (!user) return;
          
          supabase
            .from("notifications")
            .select("id", { count: "exact", head: true })
            .eq("user_id", user.id)
            .eq("read_status", false)
            .then(({ count }) => {
              setUnreadNotificationsCount(count || 0);
            });
        });
      }
    });

    return () => unsubscribe();
  }, [subscribe]);

  return (
    <aside className="w-64 flex-shrink-0 border-r border-slate-200 bg-white flex flex-col sticky top-16 h-[calc(100vh-4rem)]">
      {/* Header dengan Aksen Merah */}
      <div className="flex-shrink-0 p-6 pb-4 border-b border-slate-100">
        <h2 className="text-xs font-black uppercase tracking-[0.2em] text-slate-900 flex items-center gap-2">
          <span className="h-4 w-1 bg-red-600 block" />
          Hikaru System
        </h2>
        <p className="text-[10px] text-slate-400 font-medium mt-1 uppercase tracking-widest">Store Management</p>
      </div>

      <nav className="flex-1 overflow-y-auto px-4 py-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href || pathname.startsWith(item.href + "/");

          return (
            <Link key={item.href} href={item.href} className="block">
              <Button
                variant="ghost"
                className={cn(
                  "w-full justify-between h-11 px-3 rounded-lg transition-all duration-300 group",
                  isActive ? "bg-slate-200/80 hover:bg-slate-200/80 text-slate-950 hover:text-slate-950 font-semibold [&_svg]:text-red-600" : "text-slate-600 hover:bg-slate-200/75 hover:text-slate-950 [&_svg]:text-slate-400 hover:[&_svg]:text-slate-700"
                )}
              >
                <div className="flex items-center gap-3">
                  <Icon className={cn("h-4 w-4 transition-colors", isActive ? "text-red-600" : "text-slate-400 group-hover:text-slate-700")} />
                  <span className="font-medium text-sm">{item.label}</span>
                  {/* Japanese Text (Kanji) */}
                  <span className="text-[10px] opacity-50 ml-1 font-light">{item.jp}</span>
                </div>

                {/* Badge Aksen Merah */}
                {item.href === "/admin/dashboard" && cancelledCount !== null && cancelledCount > 0 && (
                  <span className={cn(
                    "rounded-md px-1.5 py-0 text-[10px] font-bold tracking-tight",
                    isActive ? "bg-red-600 text-white" : "bg-red-100 text-red-600"
                  )}>
                    {cancelledCount}
                  </span>
                )}

                {item.href === "/admin/notifications" && unreadNotificationsCount && unreadNotificationsCount > 0 ? (
                  <span className={cn("h-2 w-2 rounded-full", isActive ? "bg-red-500" : "bg-red-600")} />
                ) : null}
              </Button>
            </Link>
          );
        })}
      </nav>

      {/* Footer Aksen */}
      <div className="p-4 border-t border-slate-100 mt-auto">
        <div className="text-[10px] text-slate-300 text-center uppercase tracking-widest font-bold">
          Hikaru Bouken  Hikaru
        </div>
      </div>
    </aside>
  );
}