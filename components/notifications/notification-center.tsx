"use client";

import { useEffect, useState, useRef, useMemo } from "react";
import { createClient } from "@/lib/supabase/client";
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

export function NotificationCenter() {
  const [isOpen, setIsOpen] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<string>("customer");
  const [loading, setLoading] = useState(true);
  const [clearedNotificationIds, setClearedNotificationIds] = useState<Set<string>>(new Set());

  const { notifications } = useRealtimeNotifications(userId);
  const headerNotifications = useMemo(
    () => notifications.filter((n) => !clearedNotificationIds.has(n.id)),
    [notifications, clearedNotificationIds]
  );

  // Calculate unread count from header notifications
  const headerUnreadCount = headerNotifications.filter((n) => !n.read_status).length;
  const { emitDelete, emitClearAll, emitMarkAllRead, subscribe } = useNotificationsSync();
  const supabaseRef = useRef(createClient());

  useEffect(() => {
    let mounted = true;

    const getUser = async () => {
      try {
        const {
          data: { user },
        } = await supabaseRef.current.auth.getUser();

        if (!mounted) return;

        setUserId(user?.id ?? null);
        setUserRole(
          user?.app_metadata?.role ||
            user?.user_metadata?.role ||
            user?.role ||
            "customer",
        );

        // Load cleared notification IDs from localStorage
        if (user?.id) {
          const stored = localStorage.getItem(`cleared-notifications-${user.id}`);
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

  // Listen for sync events from sidebar
  useEffect(() => {
    const unsubscribe = subscribe((event) => {
      if (event.type === 'mark-all-read') {
        // The useRealtimeNotifications hook will automatically refresh
        // when the database is updated
      } else if (event.type === 'clear-all') {
        // Clear the localStorage when sidebar clears all (notifications are permanently deleted)
        if (userId) {
          localStorage.removeItem(`cleared-notifications-${userId}`);
          setClearedNotificationIds(new Set());
        }
      }
      // Note: We don't listen to 'clear-all' event for header display update because header should not follow sidebar's clear all
      // Header clear all only clears local display, sidebar clear all deletes from DB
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
      
      // Add to cleared list to persist after reload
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
      const unreadNotifications = headerNotifications.filter((n) => !n.read_status);
      const results = await Promise.all(
        unreadNotifications.map((n) =>
          fetch(`/api/notifications/${n.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ read_status: true }),
          }),
        ),
      );

      const hasFailed = results.some((r) => !r.ok);
      if (hasFailed) throw new Error("Some notifications failed to update");

      toast.success("All notifications marked as read");
      emitMarkAllRead();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to mark all as read");
    }
  };

  const handleClearAll = async () => {
    // Clear all notifications from header display only (no database operation)
    // Store cleared IDs in localStorage to persist after reload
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
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setIsOpen(true)}
        className="relative h-10 w-10 rounded-full hover:bg-slate-200/75 data-[state=open]:bg-slate-200/90 data-[state=open]:text-slate-950 active:bg-slate-200 transition-colors transition-all"
        title="Notifications"
        aria-label="Open notifications"
      >
        <Bell className="h-5 w-5 text-slate-700" />
        {headerUnreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center px-1 rounded-full bg-red-600 text-[10px] font-bold text-white border-2 border-white shadow-sm">
            {headerUnreadCount > 99 ? "99+" : headerUnreadCount}
          </span>
        )}
      </Button>

      <Sheet open={isOpen} onOpenChange={setIsOpen}>
        <SheetContent className="w-full sm:max-w-md flex flex-col p-6 border-l border-slate-200/80 bg-white shadow-xl overflow-hidden">
          {/* Top Red Accent Line */}
          <div
            aria-hidden="true"
            className="pointer-events-none select-none absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-red-600 via-red-600/45 to-transparent z-20"
          />

          {/* Subtle Cyber Grid & Kanji Watermark */}
          <div
            aria-hidden="true"
            className="pointer-events-none select-none absolute inset-0 overflow-hidden z-0"
          >
            <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(15,23,42,0.025)_1px,transparent_1px),linear-gradient(to_bottom,rgba(15,23,42,0.025)_1px,transparent_1px)] bg-[size:28px_28px]" />
            <span className="absolute -right-4 bottom-12 text-[140px] font-black text-slate-100/80 leading-none tracking-tighter">
              通知
            </span>
          </div>
          
          <SheetHeader className="border-b border-slate-100/90 pb-4 flex-shrink-0 relative z-10">
            <div className="flex items-center gap-1.5 mb-1">
              <span className="h-0.5 w-4 bg-red-600 rounded-full" />
              <span className="font-mono text-[9px] font-bold tracking-[0.22em] text-slate-400 uppercase">
                SYS // ALERT-LOG
              </span>
            </div>
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <SheetTitle className="text-sm font-black text-slate-900 tracking-tight flex items-center uppercase">
                  NOTIFICATIONS <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">通知</span>
                  {userRole === "admin" && (
                    <Badge className="bg-slate-950 text-white rounded-md text-[9px] font-black uppercase px-1.5 py-0.5 tracking-wide ml-2 border-none">
                      Admin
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
                      className="h-7 rounded-xl text-[10px] font-bold uppercase tracking-wider border-slate-200 text-slate-500 hover:bg-slate-200/75 hover:text-slate-900 transition-colors shadow-none px-2.5"
                    >
                      Mark all read
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleClearAll}
                    className="h-7 rounded-xl text-[10px] font-bold uppercase tracking-wider text-slate-400 border-slate-200 hover:border-red-200 hover:bg-red-50/40 hover:text-slate-950 transition-colors shadow-none px-2.5"
                  >
                    Clear all
                  </Button>
                </div>
              )}
            </div>
          </SheetHeader>
          <ScrollArea className="flex-1 -mx-4 px-4 h-full relative z-10">
            {loading ? (
              <div className="flex flex-col items-center justify-center h-64 text-slate-400 gap-2">
                <Loader2 className="h-5 w-5 animate-spin text-slate-300" />
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Loading notifications...</p>
              </div>
            ) : headerNotifications.length > 0 ? (
              <div className="space-y-3 py-4">
                {headerNotifications.map((notification: Notification) => (
                  <NotificationItem
                    key={notification.id}
                    notification={notification}
                    userRole={userRole}
                    onMarkAsRead={handleMarkAsRead}
                    onDelete={handleDelete}
                  />
                ))}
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
                  compact
                />
              </div>
            )}
          </ScrollArea>
          {headerNotifications.length > 0 && (
            <div className="border-t border-slate-100/90 pt-4 bg-white/95 flex-shrink-0 relative z-10 flex items-center justify-between">
              <span className="text-[10px] font-black text-slate-600 bg-slate-50 border border-slate-100 px-2.5 py-1.5 rounded-lg inline-flex items-center gap-1.5 uppercase tracking-wide">
                <span className={cn("h-1.5 w-1.5 rounded-full", headerUnreadCount > 0 ? "bg-red-500 animate-pulse" : "bg-emerald-500")} />
                {headerUnreadCount} remaining unread
              </span>
              <span className="font-mono text-[9px] font-bold tracking-[0.2em] text-slate-400 uppercase select-none">
                HUD // SYNC
              </span>
            </div>
          )}
          
        </SheetContent>
      </Sheet>
    </>
  );
}