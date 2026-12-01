"use client";

import { useState, useEffect, useTransition } from "react";
import { Audiowide } from "next/font/google";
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
  X,
  Check,
  Eye,
  Bell,
  ShoppingBag,
  Layers,
  Megaphone,
  AlertCircle,
  Inbox,
  Loader2,
  ArrowRight,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { EmptyAccentCard } from "@/components/ui/empty-accent-card";
import { formatDistanceToNow } from "date-fns";

const audiowide = Audiowide({ weight: "400", subsets: ["latin"] });
const CYBER_EASE = [0.22, 1, 0.36, 1] as const;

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

const CATEGORY_CONFIG: Record<
  string,
  {
    bg: string;
    text: string;
    border: string;
    code: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  order: {
    bg: "bg-blue-50/70",
    text: "text-blue-700",
    border: "border-blue-200",
    code: "ORD",
    icon: ShoppingBag,
  },
  product: {
    bg: "bg-emerald-50/70",
    text: "text-emerald-700",
    border: "border-emerald-200",
    code: "PRD",
    icon: Layers,
  },
  system: {
    bg: "bg-amber-50/70",
    text: "text-amber-700",
    border: "border-amber-200",
    code: "SYS",
    icon: AlertCircle,
  },
  promotional: {
    bg: "bg-purple-50/70",
    text: "text-purple-700",
    border: "border-purple-200",
    code: "PRM",
    icon: Megaphone,
  },
  general: {
    bg: "bg-slate-50",
    text: "text-slate-700",
    border: "border-slate-200",
    code: "ALR",
    icon: Bell,
  },
};

const PRIORITY_CONFIG: Record<string, { badge: string; text: string }> = {
  high: {
    badge: "bg-red-50 text-[#E10600] border-red-300",
    text: "HIGH PRIORITY",
  },
  normal: {
    badge: "bg-slate-100 text-slate-600 border-slate-200",
    text: "NORMAL",
  },
  low: {
    badge: "bg-slate-50 text-slate-400 border-slate-200/70",
    text: "LOW",
  },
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
          setUnreadCount((prev) =>
            newReadStatus ? Math.max(0, prev - 1) : prev + 1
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
      <div className="relative flex h-64 flex-col items-center justify-center gap-3 text-slate-500 bg-slate-50/40 border border-slate-200/80 rounded-none">
        <span className="absolute top-0 left-0 h-[2px] w-14 bg-[#E10600]" />
        <Loader2 className="h-5 w-5 animate-spin text-[#E10600]" />
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.25em] text-slate-400">
          SYNCHRONIZING ALERT FEED...
        </p>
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
        embedded
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* Confirmation Alert Dialog */}
      <AlertDialog open={showClearConfirm} onOpenChange={setShowClearConfirm}>
        <AlertDialogContent className="max-w-md w-full bg-white rounded-none border border-slate-300 shadow-xl p-6 relative overflow-hidden">
          <span className="absolute top-0 left-0 h-[3px] w-24 bg-[#E10600]" />
          <span className="absolute top-0 left-24 h-[3px] w-8 bg-[#FFE600]" />
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base font-black text-slate-950 tracking-tight flex items-center uppercase">
              <span
                className={`${audiowide.className} bg-[#FFE600] text-black text-[9px] px-1.5 py-0.5 mr-2`}
              >
                CLR
              </span>
              CLEAR ALL NOTIFICATIONS{" "}
              <span className="text-[#E10600] mx-1.5 font-bold normal-case">/</span>
              <span className="normal-case font-bold text-slate-500">通知削除</span>
            </AlertDialogTitle>
            <AlertDialogDescription className="font-mono text-slate-500 text-xs leading-relaxed">
              THIS ACTION CANNOT BE UNDONE. ALL NOTIFICATIONS WILL BE PERMANENTLY WIPED FROM YOUR HUB.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 pt-2">
            <AlertDialogCancel className="border-slate-300 text-slate-600 hover:bg-slate-100 hover:text-slate-950 h-9 rounded-none font-mono text-xs font-bold uppercase tracking-wider shadow-none transition-colors">
              CANCEL
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmClearAll}
              disabled={isPending}
              className="bg-[#E10600] text-white hover:bg-red-700 h-9 rounded-none font-mono text-xs font-bold uppercase tracking-wider shadow-none transition-colors"
            >
              {isPending ? (
                <div className="flex items-center gap-1.5">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>CLEARING...</span>
                </div>
              ) : (
                "CLEAR ALL"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Controls Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50/80 p-3.5 rounded-none border border-slate-200/90">
        <div>
          {unreadCount > 0 ? (
            <span className="font-mono text-[10px] font-black text-slate-950 bg-white border border-slate-300 px-2.5 py-1.5 rounded-none inline-flex items-center gap-2 uppercase tracking-wider shadow-2xs">
              <span className="h-1.5 w-1.5 bg-[#FFE600] ring-1 ring-slate-950/40 animate-pulse" />
              {unreadCount} UNREAD ALERT{unreadCount !== 1 ? "S" : ""}
            </span>
          ) : (
            <span className="font-mono text-[10px] font-black text-emerald-700 bg-emerald-50/80 border border-emerald-200 px-2.5 py-1.5 rounded-none inline-flex items-center gap-1.5 uppercase tracking-wider">
              <Check className="h-3 w-3" /> ALL CAUGHT UP
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto">
          {unreadCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleMarkAllAsRead}
              disabled={isPending}
              className="h-8 rounded-none font-mono text-[10px] font-bold uppercase tracking-wider border-slate-300 bg-white text-slate-700 hover:bg-slate-950 hover:text-white hover:border-slate-950 transition-colors shadow-none"
            >
              MARK ALL AS READ
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={handleClearAll}
            disabled={isPending || notifications.length === 0}
            className="h-8 rounded-none font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500 bg-white border-slate-300 hover:border-[#E10600] hover:bg-red-50/60 hover:text-[#E10600] transition-colors shadow-none"
          >
            CLEAR ALL
          </Button>
        </div>
      </div>

      {/* Notifications Cards Container */}
      <div className="space-y-3">
        <AnimatePresence initial={false}>
          {notifications.map((notification, index) => {
            const config =
              CATEGORY_CONFIG[notification.category || "general"] ||
              CATEGORY_CONFIG.general;
            const CategoryIcon = config.icon;
            const priority =
              PRIORITY_CONFIG[notification.priority || "normal"] ||
              PRIORITY_CONFIG.normal;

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
                  ease: CYBER_EASE,
                }}
              >
                <Card
                  className={cn(
                    "group relative border shadow-2xs rounded-none bg-white overflow-hidden transition-all duration-300 hover:border-slate-400 hover:shadow-md",
                    config.border,
                    !notification.read_status
                      ? "border-l-4 border-l-[#E10600] bg-white"
                      : "opacity-65 bg-slate-50/50 border-slate-200/80 shadow-none hover:opacity-100 hover:shadow-md"
                  )}
                >
                  {/* Subtle Corner Tech Lines */}
                  <span
                    aria-hidden="true"
                    className={cn(
                      "pointer-events-none select-none absolute top-2 right-2.5 h-[1.5px] transition-all duration-300",
                      notification.read_status
                        ? "w-2.5 bg-slate-300/80"
                        : "w-4 bg-[#E10600]/85 group-hover:w-6"
                    )}
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none select-none absolute bottom-2 right-2 h-2 w-2 border-b-[1.5px] border-r-[1.5px] border-slate-300/80 transition-colors duration-300 group-hover:border-[#E10600]/80"
                  />

                  <CardContent className="p-4 sm:p-5">
                    <div className="flex items-start gap-4">
                      {/* Category Tactical Icon Box */}
                      <div
                        className={cn(
                          "p-2.5 rounded-none border shrink-0 hidden sm:flex items-center justify-center",
                          config.bg,
                          config.border
                        )}
                      >
                        <CategoryIcon className={cn("h-4 w-4", config.text)} />
                      </div>

                      {/* Main Info */}
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`${audiowide.className} bg-slate-950 text-[#FFE600] text-[8px] px-1.5 py-0.5 leading-none`}
                          >
                            {config.code}
                          </span>

                          {!notification.read_status && (
                            <span className="h-1.5 w-1.5 bg-[#FFE600] ring-1 ring-slate-950/35 shrink-0 animate-pulse" />
                          )}

                          {notification.priority === "high" && (
                            <Badge
                              variant="outline"
                              className={cn(
                                "font-mono text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-none shadow-none",
                                priority.badge
                              )}
                            >
                              {priority.text}
                            </Badge>
                          )}

                          {notification.title && (
                            <h4
                              className={cn(
                                "text-sm font-black break-words tracking-tight uppercase",
                                !notification.read_status
                                  ? "text-slate-950"
                                  : "text-slate-600"
                              )}
                            >
                              {notification.title}
                            </h4>
                          )}
                        </div>

                        <p className="text-xs font-medium text-slate-600 break-words leading-relaxed">
                          {notification.message}
                        </p>

                        <p className="font-mono text-[10px] font-bold text-slate-400 uppercase tracking-wider pt-0.5">
                          {formatDistanceToNow(new Date(notification.created_at), {
                            addSuffix: true,
                          })}
                        </p>
                      </div>

                      {/* Actions Right Side */}
                      <div className="flex shrink-0 items-center gap-1.5 self-center">
                        {!notification.read_status ? (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              handleMarkAsRead(
                                notification.id,
                                notification.read_status
                              )
                            }
                            disabled={isPending}
                            className="h-8 w-8 p-0 rounded-none border-slate-300 text-slate-500 hover:bg-slate-950 hover:text-white hover:border-slate-950 shadow-none transition-all"
                            title="Mark as read"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                        ) : (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              handleMarkAsRead(
                                notification.id,
                                notification.read_status
                              )
                            }
                            disabled={isPending}
                            className="h-8 w-8 p-0 rounded-none border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-slate-950 hover:text-white hover:border-slate-950 shadow-none transition-all"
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
                          className="h-8 w-8 p-0 rounded-none border-slate-300 text-slate-500 hover:border-[#E10600] hover:bg-red-50/60 hover:text-[#E10600] shadow-none transition-colors"
                          title="Delete notification"
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>

                    {/* Sub Action Link Section */}
                    {notification.link && (
                      <div className="mt-3.5 pt-3 border-t border-dashed border-slate-200 flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            window.location.href = String(
                              notification.link
                            ).trim();
                          }}
                          className="cursor-pointer font-mono text-[10px] font-black uppercase tracking-wider text-slate-900 hover:text-[#E10600] inline-flex items-center gap-1.5 transition-colors group/btn"
                        >
                          VIEW DETAILS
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