// components/account/account-sidebar.tsx
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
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
import { useNotificationsSync } from "@/lib/hooks/use-notifications-sync";

interface AccountSidebarProps {
  user: {
    id: string;
    name: string | null;
    role: string;
  } | null;
}

const menuItems = [
  { href: "/account", label: "Profile", icon: User },
  { href: "/account/orders", label: "My Orders", icon: Package },
  { href: "/account/wishlist", label: "Wishlist", icon: Heart },
  { href: "/account/notifications", label: "Notifications", icon: Bell },
  { href: "/account/settings", label: "Settings", icon: Settings },
];

export function AccountSidebar({ user }: AccountSidebarProps) {
  const pathname = usePathname();
  const userId = user?.id ?? null;

  const [unreadState, setUnreadState] = useState<{
    userId: string;
    count: number;
  } | null>(null);

  const unreadCount =
    userId && unreadState?.userId === userId
      ? unreadState.count
      : 0;
      
  const { subscribe } = useNotificationsSync();

  // Fetch unread notification count for the active user.
  useEffect(() => {
    if (!userId) return;

    let active = true;

    const fetchUnreadCount = async () => {
      try {
        const supabase = createClient();
        if (!supabase) return;

        const { count, error } = await supabase
          .from("notifications")
          .select("id", { count: "exact", head: true })
          .eq("user_id", userId)
          .eq("read_status", false);

        if (error) {
          console.error(
            "Failed to fetch unread notification count:",
            error
          );
          return;
        }

        if (active) {
          setUnreadState({
            userId,
            count: count ?? 0,
          });
        }
      } catch (error) {
        console.error("Failed to fetch unread notification count:", error);
      }
    };

    void fetchUnreadCount();

    return () => {
      active = false;
    };
  }, [userId]);

  // Listen for notification synchronization events.
  useEffect(() => {
    if (!userId) return;

    let active = true;

    const unsubscribe = subscribe((event) => {
      if (event.type !== "mark-all-read" && event.type !== "clear-all") {
        return;
      }

      const supabase = createClient();
      if (!supabase) return;

      void (async () => {
        try {
          const { count, error } = await supabase
            .from("notifications")
            .select("id", { count: "exact", head: true })
            .eq("user_id", userId)
            .eq("read_status", false);

          if (error) {
            console.error("Failed to refresh unread count:", error);
            return;
          }

          if (active) {
            setUnreadState({
              userId,
              count: count ?? 0,
            });
          }
        } catch (error: unknown) {
          console.error("Failed to refresh unread count:", error);
        }
      })();
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [subscribe, userId]);

  return (
    <div className="border-slate-200/60 shadow-sm rounded-2xl bg-white p-4 select-none">
      {/* User Info Card Area */}
      <div className="flex items-center gap-3.5 px-1 py-1.5 mb-5">
        <Avatar className="h-11 w-11 border border-slate-100 rounded-xl overflow-hidden shrink-0">
          <AvatarFallback className="bg-slate-950 text-white font-bold text-sm">
            {user?.name?.charAt(0).toUpperCase() || "U"}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 leading-tight">
          <p className="font-bold text-sm text-slate-900 truncate">{user?.name || "User"}</p>
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-0.5">
            {user?.role ?? "Customer"}
          </p>
        </div>
      </div>

      <Separator className="mb-4 bg-slate-100" />

      {/* Premium Minimal Navigation Menu */}
      <nav className="space-y-1">
        {menuItems.map((item) => {
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all duration-200",
                isActive
                  ? "bg-slate-950 text-white shadow-sm [&_svg]:text-white"
                  : "text-slate-500 hover:bg-slate-50 hover:text-slate-900 [&_svg]:text-slate-400"
              )}
            >
              <div className="flex items-center gap-2.5">
                <item.icon className="h-4 w-4 shrink-0 transition-colors" />
                <span>{item.label}</span>
              </div>
              
              {item.href === "/account/notifications" && unreadCount > 0 && (
                <span className="relative flex h-2 w-2 mr-0.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-600 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-red-600"></span>
                </span>
              )}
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
    </div>
  );
}