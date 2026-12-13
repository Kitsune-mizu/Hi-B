"use client";

import { useState, useEffect, useTransition } from "react";
import { AnimatePresence } from "motion/react";
import { toast } from "sonner";
import {
  getUserNotifications,
  markNotificationAsRead,
  deleteNotification,
  markAllNotificationsAsRead,
  clearAllNotifications,
} from "@/app/actions/notification-preferences";
import { useNotificationsSync } from "@/lib/hooks/use-notifications-sync";
import { NotificationItem } from "./notification-item";
import type { Notification } from "@/lib/types";

import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Inbox, Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";
import { EmptyAccentCard } from "@/components/ui/empty-accent-card";

export function NotificationsList({ userRole = "customer" }: { userRole?: string }) {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isPending, startTransition] = useTransition();
  const [unreadCount, setUnreadCount] = useState(0);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const { subscribe, emitMarkAllRead } = useNotificationsSync();

  useEffect(() => {
    let active = true;

    const loadNotifications = async () => {
      try {
        const result = await getUserNotifications(50, 0);

        if (!active) return;

        if (result.success) {
          const notificationsData: Notification[] = (result.data ?? []).map(
            (item) => ({
              id: item.id,
              user_id: item.user_id,
              message: item.message,
              link: item.link ?? null,
              read_status: Boolean(item.read_status),
              type: (item.type || "general") as Notification["type"],
              created_at: item.created_at,
            }),
          );

          setNotifications(notificationsData);
          setUnreadCount(
            notificationsData.filter((n) => !n.read_status).length,
          );
        } else {
          toast.error(result.error || "Failed to load notifications");
        }
      } catch (error) {
        if (active) {
          console.error(error);
          toast.error("Failed to load notifications");
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    };

    void loadNotifications();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const unsubscribe = subscribe((event) => {
      if (event.type === "delete" && event.notificationId) {
        setNotifications((prev) => {
          const filtered = prev.filter((n) => n.id !== event.notificationId);
          const deletedNotif = prev.find((n) => n.id === event.notificationId);
          if (deletedNotif && !deletedNotif.read_status) {
            setUnreadCount((count) => Math.max(0, count - 1));
          }
          return filtered;
        });
      } else if (event.type === "clear-all") {
        setNotifications([]);
        setUnreadCount(0);
      } else if (event.type === "mark-all-read") {
        setNotifications((prev) =>
          prev.map((n) => ({ ...n, read_status: true })),
        );
        setUnreadCount(0);
      }
    });

    return () => unsubscribe();
  }, [subscribe]);

  const handleMarkAsRead = (id: string, currentReadStatus: boolean) => {
    startTransition(async () => {
      try {
        const result = await markNotificationAsRead(id);
        if (result.success) {
          const newReadStatus = !currentReadStatus;
          setNotifications((prev) =>
            prev.map((n) =>
              n.id === id
                ? {
                    ...n,
                    read_status: newReadStatus,
                  }
                : n,
            ),
          );
          setUnreadCount((prev) =>
            newReadStatus ? Math.max(0, prev - 1) : prev + 1,
          );
          toast.success(newReadStatus ? "Marked as read" : "Marked as unread");
        } else {
          toast.error(result.error || "Failed to update notification");
        }
      } catch (error) {
        console.error(error);
        toast.error("Failed to update notification");
      }
    });
  };

  const handleDelete = (id: string) => {
    startTransition(async () => {
      try {
        const deletedNotification = notifications.find((n) => n.id === id);
        const result = await deleteNotification(id);
        if (result.success) {
          setNotifications((prev) => prev.filter((n) => n.id !== id));
          if (deletedNotification && !deletedNotification.read_status) {
            setUnreadCount((prev) => Math.max(0, prev - 1));
          }
          toast.success("Notification deleted");
          const { notificationSync } = await import(
            "@/lib/hooks/use-notifications-sync"
          );
          notificationSync.emitDelete(id);
        } else {
          toast.error(result.error || "Failed to delete notification");
        }
      } catch (error) {
        console.error(error);
        toast.error("Failed to delete notification");
      }
    });
  };

  const handleMarkAllAsRead = () => {
    startTransition(async () => {
      try {
        const result = await markAllNotificationsAsRead();
        if (result.success) {
          setNotifications((prev) =>
            prev.map((n) => ({ ...n, read_status: true })),
          );
          setUnreadCount(0);
          toast.success("All notifications marked as read");
          emitMarkAllRead();
        } else {
          toast.error(result.error || "Failed to mark all as read");
        }
      } catch (error) {
        console.error(error);
        toast.error("Failed to mark all as read");
      }
    });
  };

  const handleClearAll = () => {
    setShowClearConfirm(true);
  };

  const confirmClearAll = () => {
    setShowClearConfirm(false);
    startTransition(async () => {
      try {
        const result = await clearAllNotifications();
        if (result.success) {
          setNotifications([]);
          setUnreadCount(0);
          toast.success("All notifications cleared");
          const { notificationSync } = await import(
            "@/lib/hooks/use-notifications-sync"
          );
          notificationSync.emitClearAll();
        } else {
          toast.error(result.error || "Failed to clear notifications");
        }
      } catch (error) {
        console.error(error);
        toast.error("Failed to clear notifications");
      }
    });
  };

  if (isLoading) {
    return (
      <div className="w-full min-h-[320px] flex flex-col items-center justify-center text-slate-400 gap-2">
        <Loader2 className="h-5 w-5 aspect-square shrink-0 origin-center animate-spin text-[#E10600]" />
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
          LOADING NOTIFICATIONS...
        </p>
      </div>
    );
  }

  if (notifications.length === 0) {
    return (
      <div className="py-2">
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
    );
  }

  return (
    <div className="space-y-4">
      <AlertDialog open={showClearConfirm} onOpenChange={setShowClearConfirm}>
        <AlertDialogContent
          className={cn(
            "max-w-md w-full bg-white shadow-xl p-6 overflow-hidden",
            userRole === "admin"
              ? "rounded-[8px] border border-slate-300"
              : "rounded-2xl border border-slate-200/80"
          )}
        >
          {userRole === "admin" && (
            <>
              <span className="absolute top-0 left-0 h-[3px] w-24 bg-[#E10600]" />
              <span className="absolute top-0 left-24 h-[3px] w-8 bg-[#FFE600]" />
            </>
          )}
          <AlertDialogHeader>
            <AlertDialogTitle className="text-sm font-black text-slate-950 tracking-tight flex items-center uppercase">
              CLEAR ALL NOTIFICATIONS{" "}
              <span className="text-[#E10600] mx-1.5 font-bold normal-case">
                /
              </span>
              <span className="normal-case font-bold text-slate-500">
                通知削除
              </span>
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-slate-500 leading-relaxed">
              This action cannot be undone. All notifications will be
              permanently cleared from your account.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 pt-2">
            <AlertDialogCancel className="h-8 rounded-full border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-950 font-mono text-[10px] font-bold uppercase tracking-wider shadow-none transition-colors px-4">
              CANCEL
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmClearAll}
              disabled={isPending}
              className="h-8 rounded-full bg-[#E10600] text-white hover:bg-red-700 font-mono text-[10px] font-bold uppercase tracking-wider shadow-none transition-colors px-4"
            >
              {isPending ? (
                <div className="flex items-center gap-1.5">
                  <Loader2 className="h-3.5 w-3.5 aspect-square shrink-0 origin-center animate-spin" />
                  <span>CLEARING...</span>
                </div>
              ) : (
                "CLEAR ALL"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Top Action Controls (Identical to Notification Side Panel) */}
      <div className="flex items-center gap-2 border-b border-slate-200/80 pb-4">
        {unreadCount > 0 && (
          <Button
            variant="outline"
            size="sm"
            onClick={handleMarkAllAsRead}
            disabled={isPending}
            className="h-7 rounded-full font-mono text-[10px] font-bold uppercase tracking-wider border-slate-200 text-slate-600 hover:bg-slate-900 hover:text-white hover:border-slate-900 transition-colors shadow-none px-3"
          >
            MARK ALL READ
          </Button>
        )}
        <Button
          variant="outline"
          size="sm"
          onClick={handleClearAll}
          disabled={isPending || notifications.length === 0}
          className="h-7 rounded-full font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500 border-slate-200 hover:border-red-200 hover:bg-red-50 hover:text-red-600 transition-colors shadow-none px-3"
        >
          CLEAR ALL
        </Button>
      </div>

      {/* Notification Items (Shared NotificationItem Component - Max 5 visible, scroll for rest) */}
      <div
        className={cn(
          "space-y-3 py-1",
          notifications.length > 5 && "max-h-[540px] overflow-y-auto pr-1.5"
        )}
      >
        <AnimatePresence initial={false}>
          {notifications.map((notification) => (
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

      {/* Bottom Status Pill (Identical to Notification Side Panel) */}
      <div className="border-t border-slate-200/80 pt-4 bg-white flex items-center">
        <span className="font-mono text-[10px] font-bold text-slate-700 bg-slate-50 border border-slate-200/80 px-3 py-1 rounded-full inline-flex items-center gap-1.5 uppercase tracking-wide">
          <span
            className={cn(
              "h-1.5 w-1.5 rounded-full",
              unreadCount > 0
                ? "bg-red-600 animate-pulse"
                : "bg-emerald-500",
            )}
          />
          {unreadCount} REMAINING UNREAD
        </span>
      </div>
    </div>
  );
}