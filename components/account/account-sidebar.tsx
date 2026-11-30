// components/account/account-sidebar.tsx
"use client";

import Link from "next/link";
import { m, useMotionTemplate, useMotionValue } from "motion/react";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  User,
  Package,
  Heart,
  Bell,
  Settings,
} from "lucide-react";
import { LogoutButton } from "@/components/auth/logout-button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";

interface AccountSidebarProps {
  user: {
    id: string;
    name: string | null;
    role: string;
  } | null;
}

const menuItems = [
  { href: "/account", label: "Profile", jp: "会員", icon: User },
  { href: "/account/orders", label: "My Orders", jp: "注文", icon: Package },
  { href: "/account/wishlist", label: "Wishlist", jp: "保存", icon: Heart },
  { href: "/account/notifications", label: "Notifications", jp: "通知", icon: Bell },
  { href: "/account/settings", label: "Settings", jp: "設定", icon: Settings },
];

export function AccountSidebar({ user }: AccountSidebarProps) {
  const pathname = usePathname();
  const mouseX = useMotionValue(-200);
  const mouseY = useMotionValue(-200);
  const spotlightBg = useMotionTemplate`radial-gradient(200px circle at ${mouseX}px ${mouseY}px, rgba(255, 230, 0, 0.14), rgba(220, 38, 38, 0.03) 50%, transparent 80%)`;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    mouseX.set(e.clientX - rect.left);
    mouseY.set(e.clientY - rect.top);
  };

  return (
    <m.div
      initial={{ opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => {
        mouseX.set(-200);
        mouseY.set(-200);
      }}
      className="group relative overflow-hidden border border-slate-200/75 shadow-sm rounded-2xl bg-white/95 p-4 select-none"
    >
      {/* Cursor-Tracking Radial Spotlight */}
      <m.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{ background: spotlightBg }}
      />
      {/* Subtle Neo-Tokyo Accents */}
      <span
        aria-hidden="true"
        className="pointer-events-none select-none absolute top-0 left-5 h-[2px] w-12 bg-gradient-to-r from-red-600 to-[#FFE600]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none select-none absolute top-2.5 right-2.5 h-2 w-2 border-t-[1.5px] border-r-[1.5px] border-slate-300/80"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none select-none absolute bottom-2.5 right-2.5 h-2 w-2 border-b-[1.5px] border-r-[1.5px] border-slate-300/80"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none select-none absolute -right-2 -top-2 text-[68px] font-black text-slate-100/80 leading-none"
      >
        光
      </span>

      {/* Telemetry Strip */}
      <div className="relative z-10 flex items-center justify-between px-1 mb-2.5">
        <div className="flex items-center gap-1.5">
          <span className="h-0.5 w-3 bg-red-600 rounded-full" />
          <span className="font-mono text-[9px] font-bold tracking-[0.2em] text-slate-400 uppercase">
            HUB // MENU
          </span>
        </div>
        <span className="inline-flex items-center gap-1 rounded bg-[#FFE600] px-1.5 py-0.2 font-mono text-[8px] font-black tracking-wider text-slate-950 uppercase">
          USR
        </span>
      </div>

      {/* User Info Card Area */}
      <div className="relative z-10 flex items-center gap-3.5 px-1 py-1.5 mb-4">
        <Avatar className="h-11 w-11 rounded-full shrink-0 ring-1 ring-slate-200/80">
          <AvatarFallback className="bg-slate-950 text-white font-bold text-sm">
            {user?.name?.charAt(0).toUpperCase() || "U"}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 leading-tight">
          <p className="font-bold text-sm text-slate-900 truncate">
            {user?.name || "User"}
          </p>
          <p className="flex items-center gap-1.5 text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mt-1">
            <span className="h-1.5 w-1.5 rounded-full bg-red-600 shrink-0" />
            <span>{user?.role ?? "Customer"}</span>
          </p>
        </div>
      </div>

      <Separator className="relative z-10 mb-3.5 bg-slate-100" />

      {/* Premium Minimal Navigation Menu */}
      <nav className="relative z-10 space-y-1">
        {menuItems.map((item) => {
          const isActive =
            item.href === "/account"
              ? pathname === "/account"
              : pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all duration-200",
                isActive
                  ? "bg-slate-950 text-white shadow-sm [&_svg]:text-red-500"
                  : "text-slate-500 hover:bg-slate-50 hover:text-slate-900 [&_svg]:text-slate-400"
              )}
            >
              <div className="flex items-center gap-2.5">
                <item.icon className="h-4 w-4 shrink-0 transition-colors" />
                <span>{item.label}</span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span
                  className={cn(
                    "text-[9px] font-medium normal-case",
                    isActive ? "text-slate-400" : "text-slate-300"
                  )}
                >
                  {item.jp}
                </span>
                {isActive && (
                  <m.span
                    layoutId="accountSidebarActiveDot"
                    className="h-1.5 w-1.5 rounded-full bg-[#FFE600] shadow-xs shrink-0"
                  />
                )}
              </div>
            </Link>
          );
        })}

        <Separator className="my-3 bg-slate-100" />

        {/* Action Logout Container */}
        <div className="px-1 pt-0.5">
          <LogoutButton
            variant="ghost"
            size="default"
            className="w-full h-10 justify-start px-3 rounded-xl text-xs font-bold uppercase tracking-wider text-red-600 hover:bg-red-50 hover:text-red-600 transition-colors"
          />
        </div>
      </nav>
    </m.div>
  );
}