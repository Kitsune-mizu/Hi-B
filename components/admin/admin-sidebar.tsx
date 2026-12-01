"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Audiowide } from "next/font/google";
import { m } from "motion/react";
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
import { HankoStamp } from "@/components/ui/neo-tokyo-accents";
import { cn } from "@/lib/utils";
import { useNotificationsSync } from "@/lib/hooks/use-notifications-sync";
import { createClient } from "@/lib/supabase/client";

const audiowide = Audiowide({ weight: "400", subsets: ["latin"] });
const CYBER_EASE = [0.22, 1, 0.36, 1] as const;

const navItems = [
  { code: "01", icon: LayoutDashboard, label: "Dashboard", jp: "管理画面", href: "/admin/dashboard" },
  { code: "02", icon: Package, label: "Products", jp: "製品", href: "/admin/products" },
  { code: "03", icon: ShoppingCart, label: "Orders", jp: "注文", href: "/admin/orders" },
  { code: "04", icon: Users, label: "Customers", jp: "顧客", href: "/admin/customers" },
  { code: "05", icon: Bell, label: "Notifications", jp: "通知", href: "/admin/notifications" },
  { code: "06", icon: BarChart3, label: "Analytics", jp: "分析", href: "/admin/analytics" },
  { code: "07", icon: Settings, label: "Settings", jp: "設定", href: "/admin/settings" },
];

export function AdminSidebar() {
  const pathname = usePathname();
  const [cancelledCount, setCancelledCount] = useState<number | null>(null);
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState<number | null>(null);
  const [digitalClock, setDigitalClock] = useState<string>("--:--:--");
  const { subscribe } = useNotificationsSync();

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setDigitalClock(
        now.toLocaleTimeString("en-GB", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        })
      );
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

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

  useEffect(() => {
    const unsubscribe = subscribe((event) => {
      if (event.type === "mark-all-read" || event.type === "clear-all") {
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
    <aside className="w-64 min-w-[16rem] max-w-[16rem] flex-shrink-0 border-r border-slate-200/90 bg-white flex flex-col sticky top-[67px] h-[calc(100vh-67px)] overflow-x-hidden select-none">
      {/* Vertical Structural Guide Line */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-2 w-px bg-slate-100" />

      <div className="flex-shrink-0 p-5 pb-4 border-b border-slate-200/80 relative bg-slate-50/50">
        <m.div
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.55, ease: CYBER_EASE }}
          style={{ originX: 0 }}
          className="absolute top-0 left-0 h-[2px] w-16 bg-[#E10600]"
        />
        <div className="flex items-center justify-between mb-1.5">
          <span className="font-mono text-[9px] tracking-[0.26em] text-slate-400 uppercase">
            CMD {"//"} NAV-SYS
          </span>
          <span className="font-mono text-[10px] font-bold text-[#E10600]">+</span>
        </div>
        <h2 className={`${audiowide.className} text-base italic uppercase tracking-[0.12em] text-slate-950 flex items-center gap-2 leading-tight`}>
          <span className="h-4 w-1 bg-[#E10600] block shrink-0" />
          HIKARU SYSTEM
        </h2>
        <div className="mt-2.5 flex items-center justify-between border border-slate-200/90 bg-white px-2.5 py-1.5">
          <span className="flex items-center gap-1.5 font-mono text-[9px] font-bold tracking-[0.18em] text-slate-400 uppercase">
            <span className="h-1.5 w-1.5 bg-[#E10600] animate-pulse" />
            SYS.CLK
          </span>
          <span
            className={`${audiowide.className} tabular-nums text-xs tracking-[0.14em] text-slate-900 leading-none`}
          >
            {digitalClock}
          </span>
        </div>
        <p className="text-[10px] font-mono text-slate-400 font-medium mt-2 uppercase tracking-[0.18em]">
          光る冒険 {"//"} STORE OPS
        </p>
      </div>

      <nav className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-4 space-y-1.5">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href || pathname.startsWith(item.href + "/");

          return (
            <Link key={item.href} href={item.href} className="block">
              <Button
                variant="ghost"
                className={cn(
                  "w-full justify-between h-11 px-3 rounded-none transition-colors duration-200 group relative border overflow-hidden",
                  isActive
                    ? "bg-slate-100/95 hover:bg-slate-100 text-slate-950 hover:text-slate-950 border-slate-300/90 shadow-2xs"
                    : "bg-transparent text-slate-600 border-transparent hover:bg-slate-50 hover:border-slate-200/80 hover:text-slate-950"
                )}
              >
                {isActive ? (
                  <span className="absolute left-0 top-0 bottom-0 w-1 bg-[#E10600]" />
                ) : (
                  <span className="absolute bottom-0 left-0 h-[2px] w-0 bg-[#E10600] transition-all duration-300 group-hover:w-full" />
                )}

                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={cn(
                      audiowide.className,
                      "text-[9px] px-1 py-0.5 leading-none tracking-wider transition-colors shrink-0",
                      isActive ? "bg-[#FFE600] text-black" : "bg-slate-100 text-slate-400 group-hover:text-slate-700"
                    )}
                  >
                    {item.code}
                  </span>
                  <Icon
                    className={cn(
                      "h-3.5 w-3.5 shrink-0 transition-colors",
                      isActive ? "text-[#E10600]" : "text-slate-400 group-hover:text-[#E10600]"
                    )}
                  />
                  <span className="font-bold text-xs uppercase tracking-wider truncate">{item.label}</span>
                  <span className={cn("text-[10px] font-normal ml-0.5 shrink-0", isActive ? "text-slate-500" : "text-slate-400/75")}>
                    {item.jp}
                  </span>
                </div>

                {item.href === "/admin/dashboard" && cancelledCount !== null && cancelledCount > 0 && (
                  <span className={cn("px-1.5 py-0.5 font-mono text-[9px] font-black tracking-tight shrink-0", isActive ? "bg-[#E10600] text-white" : "bg-red-50 border border-red-200 text-[#E10600]")}>
                    {cancelledCount}
                  </span>
                )}

                {item.href === "/admin/notifications" && unreadNotificationsCount && unreadNotificationsCount > 0 ? (
                  <span className="h-2 w-2 bg-[#E10600] animate-pulse shrink-0" />
                ) : null}
              </Button>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-200/80 mt-auto bg-slate-50/40 flex items-center justify-between relative">
        <span className="absolute -top-[7px] left-2 font-mono text-[10px] text-slate-400">+</span>
        <div>
          <p className="font-mono text-[9px] tracking-[0.22em] text-slate-400 uppercase">SECTOR.01 {"//"} ADMIN</p>
          <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-600 mt-0.5">HIKARU BOUKEN</p>
        </div>
        <HankoStamp topChar="光冒" bottomChar="認証" variant="slate" className="scale-75 origin-right" />
      </div>
    </aside>
  );
}