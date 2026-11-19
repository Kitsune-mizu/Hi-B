
/**
 * Notification Context
 * Manages notification/toast state across the application with database integration
 */

"use client";

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
} from "react";
import type { Notification } from "@/lib/types";
import { createClient } from "@/lib/supabase/client";
import { supabaseOperation, formatErrorMessage } from "@/lib/supabase/utils";
import { useAuth } from "./auth-context";

/**
 * Toast item type
 */
export interface Toast {
  id: string;
  message: string;
  type: "success" | "error" | "warning" | "info";
  duration?: number;
}

/**
 * Notification context value type
 */
export interface NotificationContextType {
  notifications: Toast[];
  persistentNotifications: Notification[];
  isLoading: boolean;
  error: string | null;
  addNotification: (notification: Omit<Toast, "id">) => void;
  removeNotification: (id: string) => void;
  clearNotifications: () => void;
  addPersistentNotification: (
    notification: Omit<Notification, "id" | "created_at">
  ) => Promise<void>;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  getUnreadCount: () => number;
}

const NotificationContext = createContext<
  NotificationContextType | undefined
>(undefined);

interface NotificationProviderProps {
  children: React.ReactNode;
}

type SupabaseClientInstance = NonNullable<ReturnType<typeof createClient>>;
type AuthUser = ReturnType<typeof useAuth>["user"];

interface NotificationProviderContentProps {
  children: React.ReactNode;
  supabase: SupabaseClientInstance;
  user: AuthUser;
  isAuthenticated: boolean;
}

/**
 * Outer provider: handles Supabase configuration.
 */
export function NotificationProvider({
  children,
}: NotificationProviderProps) {
  const { user, isAuthenticated } = useAuth();
  const supabase = createClient();

  if (!supabase) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <p className="text-red-500">
            Configuration error: Please check your environment variables.
          </p>
          <p className="mt-2 text-sm text-gray-600">
            See console for details.
          </p>
        </div>
      </div>
    );
  }

  return (
    <NotificationProviderContent
      key={isAuthenticated && user ? user.id : "anonymous"}
      supabase={supabase}
      user={user}
      isAuthenticated={isAuthenticated}
    >
      {children}
    </NotificationProviderContent>
  );
}

/**
 * Inner provider: manages toast and persistent notification state.
 * Remounting when the authenticated user changes resets previous user state.
 */
function NotificationProviderContent({
  children,
  supabase,
  user,
  isAuthenticated,
}: NotificationProviderContentProps) {
  const userId = user?.id;

  const [notifications, setNotifications] = useState<Toast[]>([]);
  const [persistentNotifications, setPersistentNotifications] =
    useState<Notification[]>([]);
  const [isLoading, setIsLoading] = useState(
    isAuthenticated && Boolean(userId)
  );
  const [error, setError] = useState<string | null>(null);

  /**
   * Remove toast notification by id.
   * Declared before addNotification to avoid accessing it before declaration.
   */
  const removeNotification = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  /**
   * Add a temporary toast notification.
   */
  const addNotification = useCallback(
    (notification: Omit<Toast, "id">) => {
      const id = `${Date.now()}-${Math.random()}`;

      const item: Toast = {
        ...notification,
        id,
      };

      setNotifications((prev) => [...prev, item]);

      if (notification.duration) {
        setTimeout(() => {
          removeNotification(id);
        }, notification.duration);
      }
    },
    [removeNotification]
  );

  /**
   * Refresh persistent notifications from database.
   */
  const refreshNotifications = useCallback(async () => {
    if (!isAuthenticated || !userId) return;

    setIsLoading(true);
    setError(null);

    try {
      const result = await supabaseOperation(async () => {
        const { data, error } = await supabase
          .from("notifications")
          .select("*")
          .eq("user_id", userId)
          .order("created_at", { ascending: false });

        return { data, error };
      }, "Failed to load notifications");

      if (result.success && result.data) {
        setPersistentNotifications(result.data);
      } else if (result.error) {
        setError(formatErrorMessage(result.error));
      }
    } catch {
      setError("Failed to load notifications");
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated, userId, supabase]);

  /**
   * Add persistent notification to database.
   */
  const addPersistentNotification = useCallback(
    async (notification: Omit<Notification, "id" | "created_at">) => {
      if (!isAuthenticated || !userId) {
        setError("Please login to create notifications");
        return;
      }

      try {
        const result = await supabaseOperation(async () => {
          const { data, error } = await supabase
            .from("notifications")
            .insert({
              ...notification,
              user_id: userId,
            })
            .select()
            .single();

          return { data, error };
        }, "Failed to create notification");

        if (result.success) {
          await refreshNotifications();
        } else if (result.error) {
          setError(formatErrorMessage(result.error));
        }
      } catch {
        setError("Failed to create notification");
      }
    },
    [isAuthenticated, userId, supabase, refreshNotifications]
  );

  /**
   * Mark a notification as read.
   */
  const markAsRead = useCallback(
    async (id: string) => {
      if (!isAuthenticated || !userId) return;

      try {
        const result = await supabaseOperation(async () => {
          const { data, error } = await supabase
            .from("notifications")
            .update({
              read_status: true,
              read_at: new Date().toISOString(),
            })
            .eq("id", id)
            .eq("user_id", userId)
            .select()
            .single();

          return { data, error };
        }, "Failed to mark notification as read");

        if (result.success) {
          await refreshNotifications();
        } else if (result.error) {
          setError(formatErrorMessage(result.error));
        }
      } catch {
        setError("Failed to mark notification as read");
      }
    },
    [isAuthenticated, userId, supabase, refreshNotifications]
  );

  /**
   * Mark all notifications as read.
   */
  const markAllAsRead = useCallback(async () => {
    if (!isAuthenticated || !userId) return;

    try {
      const result = await supabaseOperation(async () => {
        const { data, error } = await supabase
          .from("notifications")
          .update({
            read_status: true,
            read_at: new Date().toISOString(),
          })
          .eq("user_id", userId)
          .eq("read_status", false)
          .select();

        return { data, error };
      }, "Failed to mark all notifications as read");

      if (result.success) {
        await refreshNotifications();
      } else if (result.error) {
        setError(formatErrorMessage(result.error));
      }
    } catch {
      setError("Failed to mark all notifications as read");
    }
  }, [isAuthenticated, userId, supabase, refreshNotifications]);

  /**
   * Clear temporary toast notifications.
   */
  const clearNotifications = useCallback(() => {
    setNotifications([]);
  }, []);

  /**
   * Get unread persistent notification count.
   */
  const getUnreadCount = useCallback(() => {
    return persistentNotifications.filter((n) => !n.read_status).length;
  }, [persistentNotifications]);

  /**
   * Load initial persistent notifications.
   * State updates happen after the asynchronous database request.
   */
  useEffect(() => {
    if (!isAuthenticated || !userId) return;

    let cancelled = false;

    const loadInitialNotifications = async () => {
      try {
        const result = await supabaseOperation(async () => {
          const { data, error } = await supabase
            .from("notifications")
            .select("*")
            .eq("user_id", userId)
            .order("created_at", { ascending: false });

          return { data, error };
        }, "Failed to load notifications");

        if (cancelled) return;

        if (result.success && result.data) {
          setPersistentNotifications(result.data);
        } else if (result.error) {
          setError(formatErrorMessage(result.error));
        }
      } catch {
        if (!cancelled) {
          setError("Failed to load notifications");
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void loadInitialNotifications();

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, userId, supabase]);

  const value: NotificationContextType = {
    notifications,
    persistentNotifications,
    isLoading,
    error,
    addNotification,
    removeNotification,
    clearNotifications,
    addPersistentNotification,
    markAsRead,
    markAllAsRead,
    refreshNotifications,
    getUnreadCount,
  };

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

/**
 * Hook to access notification context.
 */
export function useNotification(): NotificationContextType {
  const context = useContext(NotificationContext);

  if (context === undefined) {
    throw new Error(
      "useNotification must be used within a NotificationProvider"
    );
  }

  return context;
}

/**
 * Convenience hook for showing success notification.
 */
export function useSuccessNotification() {
  const { addNotification } = useNotification();

  return (message: string, duration = 3000) => {
    addNotification({ message, type: "success", duration });
  };
}

/**
 * Convenience hook for showing error notification.
 */
export function useErrorNotification() {
  const { addNotification } = useNotification();

  return (message: string, duration = 4000) => {
    addNotification({ message, type: "error", duration });
  };
}

/**
 * Convenience hook for showing warning notification.
 */
export function useWarningNotification() {
  const { addNotification } = useNotification();

  return (message: string, duration = 3500) => {
    addNotification({ message, type: "warning", duration });
  };
}

/**
 * Convenience hook for showing info notification.
 */
export function useInfoNotification() {
  const { addNotification } = useNotification();

  return (message: string, duration = 3000) => {
    addNotification({ message, type: "info", duration });
  };
}
