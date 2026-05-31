"use client";

import { useEffect, useState, useRef } from "react";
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

export function NotificationCenter() {
  const [isOpen, setIsOpen] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<string>("customer");
  const [loading, setLoading] = useState(true);
  const [headerNotifications, setHeaderNotifications] = useState<Notification[]>([]);
  const [clearedNotificationIds, setClearedNotificationIds] = useState<Set<string>>(new Set());

  const { notifications } = useRealtimeNotifications(userId);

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

  // Sync realtime notifications to local header state, filtering out cleared ones
  useEffect(() => {
    const filtered = notifications.filter((n) => !clearedNotificationIds.has(n.id));
    setHeaderNotifications(filtered);
  }, [notifications, clearedNotificationIds]);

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
      // Also remove from local header state and add to cleared list
      setHeaderNotifications((prev) => prev.filter((n) => n.id !== notificationId));
      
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

    setHeaderNotifications([]);
    toast.success("All notifications cleared from header");
  };

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setIsOpen(true)}
        className="relative h-10 w-10 rounded-xl hover:bg-slate-50 transition-all"
        title="Notifications"
        aria-label="Open notifications"
      >
        <Bell className="h-5 w-5 text-slate-700" />
        {headerUnreadCount > 0 && (
          <span className="absolute top-1.5 right-1.5 flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-600 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-red-600"></span>
          </span>
        )}
      </Button>

      <Sheet open={isOpen} onOpenChange={setIsOpen}>
        <SheetContent className="w-full sm:max-w-md flex flex-col p-6 border-l border-slate-200/80 bg-white shadow-xl">
          
          <SheetHeader className="border-b border-slate-100 pb-4 flex-shrink-0">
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
                      className="h-7 rounded-xl text-[10px] font-bold uppercase tracking-wider border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-900 transition-colors shadow-none px-2.5"
                    >
                      Mark all read
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleClearAll}
                    className="h-7 rounded-xl text-[10px] font-bold uppercase tracking-wider text-slate-400 border-slate-200 hover:border-red-200 hover:bg-red-50/40 hover:text-red-600 transition-colors shadow-none px-2.5"
                  >
                    Clear all
                  </Button>
                </div>
              )}
            </div>
          </SheetHeader>
          <ScrollArea className="flex-1 -mx-4 px-4 h-full">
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
              <div className="flex flex-col items-center justify-center h-64 text-center p-6">
                <div className="p-4 bg-slate-50 border border-slate-100 rounded-2xl text-slate-300 mb-3">
                  <Inbox className="h-6 w-6" />
                </div>
                <h3 className="font-bold text-sm text-slate-900 mb-1 uppercase tracking-wide">
                  No notifications <span className="text-red-600 font-bold">/</span> <span className="font-bold text-slate-400 text-xs normal-case">通知なし</span>
                </h3>
                <p className="text-xs font-medium text-slate-400">You&apos;re all caught up!</p>
              </div>
            )}
          </ScrollArea>
          {headerNotifications.length > 0 && (
            <div className="border-t border-slate-100 pt-4 bg-white flex-shrink-0">
              <span className="text-[10px] font-black text-slate-600 bg-slate-50 border border-slate-100 px-2.5 py-1.5 rounded-lg inline-flex items-center gap-1.5 uppercase tracking-wide">
                <span className={cn("h-1.5 w-1.5 rounded-full", headerUnreadCount > 0 ? "bg-red-500 animate-pulse" : "bg-emerald-500")} />
                {headerUnreadCount} remaining unread
              </span>
            </div>
          )}
          
        </SheetContent>
      </Sheet>
    </>
  );
}