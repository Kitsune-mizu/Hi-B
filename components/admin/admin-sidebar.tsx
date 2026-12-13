"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { audiowide } from "@/lib/fonts";
import { m } from "motion/react";
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  Users,
  Bell,
  BarChart3,
  Activity,
  Settings,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { HankoStamp } from "@/components/ui/neo-tokyo-accents";
import { cn } from "@/lib/utils";
import { useNotificationsSync } from "@/lib/hooks/use-notifications-sync";
import { createClient } from "@/lib/supabase/client";

const CYBER_EASE = [0.22, 1, 0.36, 1] as const;

const navItems = [
  { code: "01", icon: LayoutDashboard, label: "Dashboard", jp: "\u7ba1\u7406\u753b\u9762", href: "/admin/dashboard" },
  { code: "02", icon: Package, label: "Products", jp: "\u88fd\u54c1", href: "/admin/products" },
  { code: "03", icon: ShoppingCart, label: "Orders", jp: "\u6ce8\u6587", href: "/admin/orders" },
  { code: "04", icon: Users, label: "Customers", jp: "\u9867\u5ba2", href: "/admin/customers" },
  { code: "05", icon: Bell, label: "Notifications", jp: "\u901a\u77e5", href: "/admin/notifications" },
  { code: "06", icon: BarChart3, label: "Analytics", jp: "\u5206\u6790", href: "/admin/analytics" },
  { code: "07", icon: Activity, label: "Monitoring", jp: "\u76e3\u8996", href: "/admin/monitoring" },
  { code: "08", icon: Settings, label: "Settings", jp: "\u8a2d\u5b9a", href: "/admin/settings" },
];

export function AdminSidebar({ deviceLinkRequired }: { deviceLinkRequired: boolean }) {
  const pathname = usePathname();
  const visibleNavItems = deviceLinkRequired
    ? navItems
    : navItems.filter((item) =>
        [
          "/admin/dashboard",
          "/admin/products",
          "/admin/orders",
          "/admin/notifications",
          "/admin/settings",
        ].includes(item.href),
      );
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

      {/* Upgraded Hikaru System Header Module */}
      <div className="flex-shrink-0 p-4 border-b border-slate-200/80 relative bg-gradient-to-b from-slate-50/90 to-white">
        <div className="absolute top-0 left-0 right-0 flex h-[2px]">
          <m.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.55, ease: CYBER_EASE }}
            style={{ originX: 0 }}
            className="h-full w-20 bg-[#E10600]"
          />
          <m.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.4, delay: 0.12, ease: CYBER_EASE }}
            style={{ originX: 0 }}
            className="h-full w-6 bg-[#FFE600]"
          />
        </div>

        <div className="rounded-[8px] border border-slate-200/90 bg-white/95 p-3.5 shadow-2xs relative overflow-hidden">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1.5 right-1.5 h-2 w-2 border-t border-r border-slate-300"
          />

          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="font-mono text-[9px] font-bold tracking-[0.22em] text-slate-400 uppercase">
              CMD {"//"} NAV-SYS
            </span>
            <span className="inline-flex items-center gap-1 rounded-[4px] border border-emerald-200 bg-emerald-50/80 px-1.5 py-0.5 font-mono text-[8px] font-black tracking-wider text-emerald-700 uppercase">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              ONLINE
            </span>
          </div>

          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 h-7 w-1 rounded-[2px] bg-[#E10600] shrink-0" />
            <div className="min-w-0">
              <h2
                className={`${audiowide.className} text-[15px] italic uppercase tracking-[0.11em] text-slate-950 leading-none`}
              >
                HIKARU SYSTEM
              </h2>
              <p className="text-[10px] font-mono text-slate-500 font-semibold mt-1.5 uppercase tracking-[0.16em] truncate">
                {"\u5149\u308b\u5192\u967a"} {"//"} STORE OPS
              </p>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between rounded-[6px] border border-slate-200/90 bg-slate-50/80 px-2.5 py-1.5">
            <div className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-[1px] bg-[#E10600]" />
              <span className="font-mono text-[9px] font-bold tracking-[0.18em] text-slate-500 uppercase">
                SYS.CLK
              </span>
            </div>
            <span
              suppressHydrationWarning
              className={`${audiowide.className} tabular-nums text-xs tracking-[0.14em] text-slate-900 leading-none`}
            >
              {digitalClock}
            </span>
          </div>
        </div>
      </div>

      {/* Navigation Items (Non-Capsule, No Red Line on Hover) */}
      <nav className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-4 space-y-1.5">
        {visibleNavItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href || pathname.startsWith(item.href + "/");

          return (
            <Link key={item.href} href={item.href} className="block">
              <Button
                variant="ghost"
                className={cn(
                  "w-full justify-between h-11 px-3.5 rounded-[8px] transition-all duration-200 active:scale-[0.99] group relative border overflow-hidden",
                  isActive
                    ? "bg-slate-100/95 hover:bg-slate-100 text-slate-950 hover:text-slate-950 border-slate-300/90 shadow-2xs"
                    : "bg-transparent text-slate-600 border-transparent hover:bg-slate-100/80 hover:border-slate-300/80 hover:text-slate-950"
                )}
              >
                <span
                  className={cn(
                    "absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-[2px] bg-[#E10600] transition-transform duration-200 origin-center",
                    isActive ? "scale-y-100" : "scale-y-0 group-hover:scale-y-100 opacity-75"
                  )}
                />

                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={cn(
                      audiowide.className,
                      "rounded-[4px] text-[9px] px-1.5 py-0.5 leading-none tracking-wider transition-colors duration-200 shrink-0",
                      isActive
                        ? "bg-[#FFE600] text-slate-950"
                        : "bg-slate-100 text-slate-500 group-hover:bg-slate-900 group-hover:text-white"
                    )}
                  >
                    {item.code}
                  </span>
                  <Icon
                    className={cn(
                      "h-3.5 w-3.5 shrink-0 transition-colors duration-200",
                      isActive ? "text-[#E10600]" : "text-slate-400 group-hover:text-[#E10600]"
                    )}
                  />
                  <span className="font-bold text-xs uppercase tracking-wider truncate">
                    {item.label}
                  </span>
                  <span
                    className={cn(
                      "text-[10px] font-normal ml-0.5 shrink-0",
                      isActive ? "text-slate-500" : "text-slate-400/75"
                    )}
                  >
                    {item.jp}
                  </span>
                </div>

                {item.href === "/admin/dashboard" && cancelledCount !== null && cancelledCount > 0 && (
                  <span
                    className={cn(
                      "rounded-[4px] px-1.5 py-0.5 font-mono text-[9px] font-black tracking-tight shrink-0",
                      isActive
                        ? "bg-[#E10600] text-white"
                        : "bg-red-50 border border-red-200 text-[#E10600]"
                    )}
                  >
                    {cancelledCount}
                  </span>
                )}

                {item.href === "/admin/notifications" && unreadNotificationsCount && unreadNotificationsCount > 0 ? (
                  <span className="h-2 w-2 rounded-full bg-[#E10600] animate-pulse shrink-0" />
                ) : null}
              </Button>
            </Link>
          );
        })}
      </nav>

      {/* Bottom Footer Stamp */}
      <div className="p-4 border-t border-slate-200/80 mt-auto bg-slate-50/40 flex items-center justify-between relative">
        <span className="absolute -top-[7px] left-2 font-mono text-[10px] text-slate-400">+</span>
        <div>
          <p className="font-mono text-[9px] tracking-[0.22em] text-slate-400 uppercase">
            SECTOR.01 {"//"} {deviceLinkRequired ? "ADMIN" : "OPERATOR"}
          </p>
          <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-600 mt-0.5">HIKARU BOUKEN</p>
        </div>
        <HankoStamp
          topChar={"\u5149\u5192"}
          bottomChar={"\u8a8d\u8a3c"}
          variant="slate"
          className="scale-75 origin-right"
        />
      </div>
    </aside>
  );
}