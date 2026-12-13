"use client";

import { useEffect, useState, useMemo } from "react";
import { audiowide } from "@/lib/fonts";
import { m, AnimatePresence } from "motion/react";
import { createClient } from "@/lib/supabase/client";
import { getTrustedUserRole } from "@/lib/supabase/user-role";
import { useRealtimeNotifications } from "@/lib/hooks/use-realtime";
import { useNotificationsSync } from "@/lib/hooks/use-notifications-sync";
import { NotificationItem } from "./notification-item";
import type { Notification } from "@/lib/types";

import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";

import { Bell, Inbox, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { EmptyAccentCard } from "@/components/ui/empty-accent-card";

const SPRING_TACTILE = { type: "spring" as const, stiffness: 420, damping: 28 };

interface NotificationCenterProps {
  roundedTrigger?: boolean;
  onUnreadCountChange?: (count: number) => void;
}

export function NotificationCenter({
  roundedTrigger = false,
  onUnreadCountChange,
}: NotificationCenterProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<string>("customer");
  const [loading, setLoading] = useState(true);
  const [clearedNotificationIds, setClearedNotificationIds] = useState<Set<string>>(
    new Set()
  );

  const { notifications } = useRealtimeNotifications(userId);
  const headerNotifications = useMemo(
    () => notifications.filter((n) => !clearedNotificationIds.has(n.id)),
    [notifications, clearedNotificationIds]
  );

  const headerUnreadCount = headerNotifications.filter(
    (n) => !n.read_status
  ).length;

  useEffect(() => {
    onUnreadCountChange?.(headerUnreadCount);
  }, [headerUnreadCount, onUnreadCountChange]);

  const { emitDelete, emitMarkAllRead, subscribe } = useNotificationsSync();

  useEffect(() => {
    const supabase = createClient();
    let mounted = true;

    const getUser = async () => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!mounted) return;

        setUserId(user?.id ?? null);

        if (user?.id) {
          const profileRole = await getTrustedUserRole(supabase, user.id);
          if (mounted) {
            setUserRole(profileRole ?? "customer");
          }
          const stored = localStorage.getItem(
            `cleared-notifications-${user.id}`
          );
          if (stored) {
            setClearedNotificationIds(new Set(JSON.parse(stored)));
          }
        }
      } catch (error) {
        if (mounted) {
          console.error("Error fetching user:", error);
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    getUser();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const unsubscribe = subscribe((event) => {
      if (event.type === "mark-all-read") {
        // Handled by realtime subscription
      } else if (event.type === "clear-all") {
        if (userId) {
          localStorage.removeItem(`cleared-notifications-${userId}`);
          setClearedNotificationIds(new Set());
        }
      }
    });

    return () => unsubscribe();
  }, [subscribe, userId]);

  const handleMarkAsRead = async (notificationId: string, isRead: boolean) => {
    try {
      const response = await fetch(`/api/notifications/${notificationId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ read_status: !isRead }),
      });

      if (!response.ok) throw new Error("Failed to update notification");
      toast.success(isRead ? "Marked as unread" : "Marked as read");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Error");
    }
  };

  const handleDelete = async (notificationId: string) => {
    try {
      const response = await fetch(`/api/notifications/${notificationId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ read_status: true }),
      });

      if (!response.ok) throw new Error("Failed to dismiss notification");
      toast.success("Notification dismissed");
      emitDelete(notificationId);

      const newClearedIds = new Set(clearedNotificationIds);
      newClearedIds.add(notificationId);
      setClearedNotificationIds(newClearedIds);

      if (userId) {
        localStorage.setItem(
          `cleared-notifications-${userId}`,
          JSON.stringify(Array.from(newClearedIds))
        );
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Error");
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      const unreadNotifications = headerNotifications.filter(
        (n) => !n.read_status
      );
      const results = await Promise.all(
        unreadNotifications.map((n) =>
          fetch(`/api/notifications/${n.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ read_status: true }),
          })
        )
      );

      const hasFailed = results.some((r) => !r.ok);
      if (hasFailed) throw new Error("Some notifications failed to update");

      toast.success("All notifications marked as read");
      emitMarkAllRead();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to mark all as read"
      );
    }
  };

  const handleClearAll = async () => {
    const newClearedIds = new Set(clearedNotificationIds);
    headerNotifications.forEach((n) => newClearedIds.add(n.id));
    setClearedNotificationIds(newClearedIds);

    if (userId) {
      localStorage.setItem(
        `cleared-notifications-${userId}`,
        JSON.stringify(Array.from(newClearedIds))
      );
    }

    toast.success("All notifications cleared from header");
  };

  return (
    <>
      <m.div
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.92 }}
        transition={SPRING_TACTILE}
      >
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setIsOpen(true)}
          className={cn(
            "relative h-10 w-10 transition-colors",
            roundedTrigger
              ? cn(
                  "rounded-full",
                  isOpen
                    ? "bg-slate-200/90 text-slate-950 hover:bg-slate-200/90"
                    : "hover:bg-slate-200/75 active:bg-slate-200"
                )
              : cn(
                  "rounded-[8px] border border-transparent",
                  isOpen
                    ? "bg-slate-200/90 border-slate-300 text-slate-950"
                    : "hover:bg-slate-200/75 hover:border-slate-300/80 active:bg-slate-200"
                )
          )}
          title="Notifications"
          aria-label="Open notifications"
        >
          <Bell className={cn("h-5 w-5", roundedTrigger ? "text-slate-700" : "text-slate-800")} />
          {headerUnreadCount > 0 && (
            <m.span
              key={headerUnreadCount}
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={SPRING_TACTILE}
              className={
                roundedTrigger
                  ? "absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center px-1 rounded-full bg-red-600 text-[10px] font-bold text-white border-2 border-white shadow-sm"
                  : "absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center px-1 rounded-[6px] bg-[#E10600] font-mono text-[10px] font-black text-white border border-white shadow-xs"
              }
            >
              {headerUnreadCount > 99 ? "99+" : headerUnreadCount}
            </m.span>
          )}
        </Button>
      </m.div>

      <Sheet open={isOpen} onOpenChange={setIsOpen}>
        <SheetContent
          aria-describedby={undefined}
          className={cn(
            "w-full sm:max-w-md flex flex-col p-0 border-l border-slate-200/80 bg-white shadow-xl overflow-hidden [&>button]:z-30",
            userRole === "admin"
              ? "rounded-l-[8px] [&>button]:rounded-[6px]"
              : "rounded-l-2xl [&>button]:rounded-full"
          )}
        >
          <div className="relative flex flex-1 min-h-0 flex-col p-6 overflow-hidden bg-white">
            <SheetHeader className="border-b border-slate-200/80 pb-4 flex-shrink-0">
              <div className="flex items-center gap-1.5 mb-1">
                <span className="h-0.5 w-4 rounded-full bg-[#E10600]" />
                <span className="font-mono text-[9px] font-bold tracking-[0.22em] text-slate-400 uppercase">
                  SYS // ALERT-LOG
                </span>
                <span
                  className={`${audiowide.className} inline-flex items-center ${userRole === "admin" ? "rounded-[4px]" : "rounded"} bg-[#FFE600] px-1.5 py-0.5 text-[8px] tracking-wider text-slate-950 uppercase`}
                >
                  LIVE
                </span>
              </div>
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <SheetTitle className="text-sm font-black text-slate-950 tracking-tight flex items-center uppercase">
                    NOTIFICATIONS{" "}
                    <span className="text-[#E10600] mx-1.5 font-bold normal-case">
                      /
                    </span>
                    <span className="normal-case font-bold text-slate-500">
                      通知
                    </span>
                    {userRole === "admin" && (
                      <Badge className="bg-slate-950 text-[#FFE600] rounded-[4px] font-mono text-[9px] font-black uppercase px-2 py-0.5 tracking-wide ml-2 border-none">
                        ADMIN
                      </Badge>
                    )}
                  </SheetTitle>
                </div>
                {headerNotifications.length > 0 && (
                  <div className="flex items-center gap-2 pt-0.5">
                    {headerUnreadCount > 0 && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleMarkAllAsRead}
                        className="h-7 rounded-full font-mono text-[10px] font-bold uppercase tracking-wider border-slate-200 text-slate-600 hover:bg-slate-900 hover:text-white hover:border-slate-900 transition-colors shadow-none px-3"
                      >
                        MARK ALL READ
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleClearAll}
                      className="h-7 rounded-full font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500 border-slate-200 hover:border-red-200 hover:bg-red-50 hover:text-red-600 transition-colors shadow-none px-3"
                    >
                      CLEAR ALL
                    </Button>
                  </div>
                )}
              </div>
            </SheetHeader>

            {loading ? (
              <div className="flex-1 min-h-0 flex flex-col items-center justify-center text-slate-400 gap-2">
                <Loader2 className="h-5 w-5 aspect-square shrink-0 origin-center animate-spin text-[#E10600]" />
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
                  LOADING NOTIFICATIONS...
                </p>
              </div>
            ) : (
              <ScrollArea className="flex-1 min-h-0 -mx-4 px-4">
                {headerNotifications.length > 0 ? (
                  <div className="space-y-3 py-4">
                    <AnimatePresence initial={false}>
                      {headerNotifications.map((notification: Notification) => (
                        <NotificationItem
                          key={notification.id}
                          notification={notification}
                          userRole={userRole}
                          onMarkAsRead={handleMarkAsRead}
                          onDelete={handleDelete}
                        />
                      ))}
                    </AnimatePresence>
                  </div>
                ) : (
                  <div className="py-4">
                    <EmptyAccentCard
                      icon={<Inbox className="h-5 w-5" />}
                      title="No Notifications"
                      japaneseTitle="通知なし"
                      japaneseSubtitle="新しい通知はありません"
                      description="You're all caught up! New updates and alerts will appear here."
                      kanjiWatermark="通"
                      embedded
                      compact
                    />
                  </div>
                )}
              </ScrollArea>
            )}

            {headerNotifications.length > 0 && (
              <div className="border-t border-slate-200/80 pt-4 bg-white flex-shrink-0 flex items-center">
                <span className="font-mono text-[10px] font-bold text-slate-700 bg-slate-50 border border-slate-200/80 px-3 py-1 rounded-full inline-flex items-center gap-1.5 uppercase tracking-wide">
                  <span
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      headerUnreadCount > 0
                        ? "bg-red-600 animate-pulse"
                        : "bg-emerald-500"
                    )}
                  />
                  {headerUnreadCount} REMAINING UNREAD
                </span>
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
