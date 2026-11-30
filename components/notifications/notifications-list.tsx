"use client";

import { useState, useEffect, useTransition } from "react";
import { m, AnimatePresence } from "motion/react";
import { toast } from "sonner";
import {
  getUserNotifications,
  markNotificationAsRead,
  deleteNotification,
  markAllNotificationsAsRead,
  clearAllNotifications,
} from "@/app/actions/notification-preferences";
import { useNotificationsSync } from "@/lib/hooks/use-notifications-sync";

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
import {
  X, Check, Eye, Bell, ShoppingBag,
  Layers, Megaphone, AlertCircle, Inbox, Loader2, ArrowRight
} from "lucide-react";

import { cn } from "@/lib/utils";
import { EmptyAccentCard } from "@/components/ui/empty-accent-card";
import { formatDistanceToNow } from "date-fns";

interface Notification {
  id: string;
  title?: string;
  message: string;
  type?: string;
  category?: string;
  priority?: string;
  read_status: boolean;
  read_at?: string | null;
  created_at: string;
  link?: string;
}

const CATEGORY_CONFIG: Record<string, { bg: string; text: string; border: string; icon: React.ComponentType<{ className?: string }> }> = {
  order: { bg: "bg-blue-50/50", text: "text-blue-600", border: "border-blue-100/60", icon: ShoppingBag },
  product: { bg: "bg-emerald-50/50", text: "text-emerald-600", border: "border-emerald-100/60", icon: Layers },
  system: { bg: "bg-amber-50/50", text: "text-amber-600", border: "border-amber-100/60", icon: AlertCircle },
  promotional: { bg: "bg-purple-50/50", text: "text-purple-600", border: "border-purple-100/60", icon: Megaphone },
  general: { bg: "bg-slate-50", text: "text-slate-600", border: "border-slate-100", icon: Bell },
};

const PRIORITY_CONFIG: Record<string, { badge: string; text: string }> = {
  high: { badge: "bg-red-50 text-red-600 border-red-100", text: "High Priority" },
  normal: { badge: "bg-slate-50 text-slate-500 border-slate-100", text: "Normal" },
  low: { badge: "bg-slate-50 text-slate-400 border-slate-100/50", text: "Low" },
};

export function NotificationsList() {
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
          const notificationsData = (result.data ?? []) as Notification[];

          setNotifications(notificationsData);
          setUnreadCount(
            notificationsData.filter((n) => !n.read_status).length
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
        const now = new Date().toISOString();
        setNotifications((prev) =>
          prev.map((n) => ({ ...n, read_status: true, read_at: now })),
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
                    read_at: newReadStatus ? new Date().toISOString() : null,
                  }
                : n,
            ),
          );
          setUnreadCount((prev) => (newReadStatus ? Math.max(0, prev - 1) : prev + 1));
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
          const { notificationSync } = await import("@/lib/hooks/use-notifications-sync");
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
          const now = new Date().toISOString();
          setNotifications((prev) =>
            prev.map((n) => ({ ...n, read_status: true, read_at: now })),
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
          const { notificationSync } = await import("@/lib/hooks/use-notifications-sync");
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
      <div className="flex h-64 flex-col items-center justify-center gap-2 text-slate-500 bg-white rounded-2xl border border-slate-100 shadow-sm">
        <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
        <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Loading notifications...</p>
      </div>
    );
  }

  if (notifications.length === 0) {
    return (
      <EmptyAccentCard
        icon={<Inbox className="h-5 w-5" />}
        title="No Notifications"
        japaneseTitle="通知なし"
        japaneseSubtitle="新しい通知はありません"
        description="You're all caught up! New updates and alerts will appear here."
        kanjiWatermark="通"
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* Confirmation Alert Dialog */}
      <AlertDialog open={showClearConfirm} onOpenChange={setShowClearConfirm}>
        <AlertDialogContent className="max-w-md w-full bg-white rounded-2xl border border-slate-200/60 shadow-lg p-6">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base font-black text-slate-900 tracking-tight flex items-center uppercase">
              CLEAR ALL NOTIFICATIONS <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">通知削除</span>
            </AlertDialogTitle>
            <AlertDialogDescription className="text-slate-400 text-xs font-medium leading-relaxed">
              This action cannot be undone. All notifications will be permanently wiped from your hub.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-3 pt-2">
            <AlertDialogCancel className="border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-900 h-9 rounded-xl text-xs font-bold uppercase tracking-wider shadow-none transition-colors">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmClearAll}
              disabled={isPending}
              className="bg-red-600 text-white hover:bg-red-700 h-9 rounded-xl text-xs font-bold uppercase tracking-wider shadow-sm transition-colors"
            >
              {isPending ? (
                <div className="flex items-center gap-1.5">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Clearing...</span>
                </div>
              ) : (
                "Clear All"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Controls Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50/70 p-3.5 rounded-2xl border border-slate-200/60">
        <div>
          {unreadCount > 0 ? (
            <span className="text-[10px] font-black text-slate-900 bg-white border border-slate-200/80 px-2.5 py-1 rounded-lg inline-flex items-center gap-1.5 uppercase tracking-wide shadow-2xs">
              <span className="h-1.5 w-1.5 rounded-full bg-[#FFE600] ring-1 ring-slate-900/30 animate-pulse" />
              {unreadCount} Unread Alert{unreadCount !== 1 ? "s" : ""}
            </span>
          ) : (
            <span className="text-[10px] font-black text-emerald-600 bg-emerald-50/60 border border-emerald-100 px-2.5 py-1 rounded-lg inline-flex items-center gap-1.5 uppercase tracking-wide">
              <Check className="h-3 w-3" /> All caught up
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 self-end sm:self-auto">
          {unreadCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleMarkAllAsRead}
              disabled={isPending}
              className="h-8 rounded-xl text-[10px] font-bold uppercase tracking-wider border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors shadow-none"
            >
              Mark all as read
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={handleClearAll}
            disabled={isPending || notifications.length === 0}
            className="h-8 rounded-xl text-[10px] font-bold uppercase tracking-wider text-slate-400 bg-white border-slate-200 hover:border-red-200 hover:bg-red-50/40 hover:text-red-600 transition-colors shadow-none"
          >
            Clear all
          </Button>
        </div>
      </div>

      {/* Notifications Cards Container */}
      <div className="space-y-3">
        <AnimatePresence initial={false}>
          {notifications.map((notification, index) => {
            const config = CATEGORY_CONFIG[notification.category || "general"] || CATEGORY_CONFIG.general;
            const CategoryIcon = config.icon;
            const priority = PRIORITY_CONFIG[notification.priority || "normal"] || PRIORITY_CONFIG.normal;

            return (
              <m.div
                key={notification.id}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{
                  duration: 0.3,
                  delay: Math.min(index * 0.03, 0.2),
                  ease: [0.22, 1, 0.36, 1],
                }}
              >
                <Card
                  className={cn(
                    "group relative border shadow-sm rounded-2xl bg-white overflow-hidden transition-all duration-300 hover:border-slate-300 hover:shadow-md",
                    config.border,
                    !notification.read_status
                      ? "border-l-4 border-l-red-600 bg-white"
                      : "opacity-65 bg-slate-50/40 border-slate-100 shadow-none hover:opacity-100 hover:shadow-md"
                  )}
                >
                  {/* Subtle Corner Tech Lines */}
                  <span
                    aria-hidden="true"
                    className={cn(
                      "pointer-events-none select-none absolute top-2 right-2.5 h-[1.5px] transition-all duration-300",
                      notification.read_status
                        ? "w-2.5 bg-slate-300/70"
                        : "w-3.5 bg-red-600/75 group-hover:w-5"
                    )}
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none select-none absolute bottom-2 right-2 h-2 w-2 border-b-[1.5px] border-r-[1.5px] border-slate-300/70 transition-colors duration-300 group-hover:border-red-500/70"
                  />

                  <CardContent className="p-4 sm:p-5">
                    <div className="flex items-start gap-4">
                      {/* Category Circle Icon */}
                      <div className={cn("p-2.5 rounded-xl border shrink-0 hidden sm:block", config.bg, config.border)}>
                        <CategoryIcon className={cn("h-4 w-4", config.text)} />
                      </div>

                      {/* Main Teks Info */}
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {!notification.read_status && (
                            <span className="h-1.5 w-1.5 rounded-full bg-[#FFE600] ring-1 ring-slate-900/25 shrink-0 animate-pulse" />
                          )}

                          {notification.priority === "high" && (
                            <Badge variant="outline" className={cn("text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded shadow-none", priority.badge)}>
                              {priority.text}
                            </Badge>
                          )}

                          {notification.title && (
                            <h4 className={cn("text-sm font-bold text-slate-900 break-words tracking-tight", !notification.read_status ? "text-slate-900" : "text-slate-600")}>
                              {notification.title}
                            </h4>
                          )}
                        </div>

                        <p className="text-xs font-medium text-slate-600 break-words leading-relaxed">
                          {notification.message}
                        </p>

                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide pt-0.5">
                          {formatDistanceToNow(new Date(notification.created_at), { addSuffix: true })}
                        </p>
                      </div>

                      {/* Actions Right Side */}
                      <div className="flex shrink-0 items-center gap-2 self-center">
                        {!notification.read_status ? (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleMarkAsRead(notification.id, notification.read_status)}
                            disabled={isPending}
                            className="h-8 w-8 p-0 rounded-xl border-slate-200 text-slate-400 hover:bg-slate-900 hover:text-white hover:border-slate-900 shadow-none transition-all"
                            title="Mark as read"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                        ) : (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleMarkAsRead(notification.id, notification.read_status)}
                            disabled={isPending}
                            className="h-8 w-8 p-0 rounded-xl border-emerald-100 bg-emerald-50 text-emerald-600 hover:bg-slate-900 hover:text-white hover:border-slate-900 shadow-none transition-all"
                            title="Mark as unread"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </Button>
                        )}

                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleDelete(notification.id)}
                          disabled={isPending}
                          className="h-8 w-8 p-0 rounded-xl border-slate-200 text-slate-400 hover:border-red-200 hover:bg-red-50/40 hover:text-red-600 shadow-none"
                          title="Delete notification"
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>

                    {/* Sub Action Link Section */}
                    {notification.link && (
                      <div className="mt-3.5 pt-3 border-t border-dashed border-slate-100 flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            window.location.href = String(notification.link).trim();
                          }}
                          className="cursor-pointer text-[11px] font-bold uppercase tracking-wider text-slate-800 hover:text-red-600 inline-flex items-center gap-1 transition-colors group/btn"
                        >
                          View Details
                          <ArrowRight className="h-3 w-3 transition-transform group-hover/btn:translate-x-0.5" />
                        </button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </m.div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
}