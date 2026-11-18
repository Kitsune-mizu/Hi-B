/**
 * Notification Context
 * Manages notification/toast state across the application with database integration
 */

"use client";

import React, { createContext, useContext, useState, useCallback, useEffect } from "react";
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
  addPersistentNotification: (notification: Omit<Notification, "id" | "created_at">) => Promise<void>;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  getUnreadCount: () => number;
}

/**
 * Create notification context
 */
const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

/**
 * Notification provider component props
 */
interface NotificationProviderProps {
  children: React.ReactNode;
}

/**
 * Notification provider component
 * Manages toast/notification state for the application with database integration
 */
export function NotificationProvider({ children }: NotificationProviderProps) {
  const [notifications, setNotifications] = useState<Toast[]>([]);
  const [persistentNotifications, setPersistentNotifications] = useState<Notification[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { user, isAuthenticated } = useAuth();
  const supabase = createClient();
  
  if (!supabase) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <p className="text-red-500">Configuration error: Please check your environment variables.</p>
          <p className="text-sm text-gray-600 mt-2">See console for details.</p>
        </div>
      </div>
    );
  }

  // Load persistent notifications when user authenticates
  useEffect(() => {
    if (isAuthenticated && user) {
      refreshNotifications();
    } else if (!isAuthenticated) {
      setPersistentNotifications([]);
      setError(null);
    }
  }, [isAuthenticated, user]);

  /**
   * Refresh notifications from database
   */
  const refreshNotifications = useCallback(async () => {
    if (!isAuthenticated || !user) return;

    setIsLoading(true);
    setError(null);

    try {
      const result = await supabaseOperation(async () => {
        const { data, error } = await supabase
          .from("notifications")
          .select("*")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false });

        return { data, error };
      }, "Failed to load notifications");

      if (result.success && result.data) {
        setPersistentNotifications(result.data);
      } else if (result.error) {
        setError(formatErrorMessage(result.error));
      }
    } catch (err) {
      setError("Failed to load notifications");
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated, user, supabase]);

  /**
   * Add new notification
   */
  const addNotification = useCallback((notification: Omit<Toast, "id">) => {
    const id = `${Date.now()}-${Math.random()}`;
    const item: Toast = {
      ...notification,
      id,
    };

    setNotifications((prev) => [...prev, item]);

    // Auto-remove notification after duration
    if (notification.duration) {
      setTimeout(() => {
        removeNotification(id);
      }, notification.duration);
    }
  }, []);

  /**
   * Remove notification by id
   */
  const removeNotification = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  /**
   * Add persistent notification to database
   */
  const addPersistentNotification = useCallback(
    async (notification: Omit<Notification, "id" | "created_at">) => {
      if (!isAuthenticated || !user) {
        setError("Please login to create notifications");
        return;
      }

      try {
        const result = await supabaseOperation(async () => {
          const { user_id, ...notificationData } = notification;
          const { data, error } = await supabase
            .from("notifications")
            .insert({
              user_id: user.id,
              ...notificationData,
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
      } catch (err) {
        setError("Failed to create notification");
      }
    },
    [isAuthenticated, user, supabase, refreshNotifications]
  );

  /**
   * Mark notification as read
   */
  const markAsRead = useCallback(
    async (id: string) => {
      if (!isAuthenticated || !user) return;

      try {
        const result = await supabaseOperation(async () => {
          const { data, error } = await supabase
            .from("notifications")
            .update({ 
              read_status: true, 
              read_at: new Date().toISOString() 
            })
            .eq("id", id)
            .eq("user_id", user.id)
            .select()
            .single();

          return { data, error };
        }, "Failed to mark notification as read");

        if (result.success) {
          await refreshNotifications();
        } else if (result.error) {
          setError(formatErrorMessage(result.error));
        }
      } catch (err) {
        setError("Failed to mark notification as read");
      }
    },
    [isAuthenticated, user, supabase, refreshNotifications]
  );

  /**
   * Mark all notifications as read
   */
  const markAllAsRead = useCallback(
    async () => {
      if (!isAuthenticated || !user) return;

      try {
        const result = await supabaseOperation(async () => {
          const { data, error } = await supabase
            .from("notifications")
            .update({ 
              read_status: true, 
              read_at: new Date().toISOString() 
            })
            .eq("user_id", user.id)
            .eq("read_status", false)
            .select();

          return { data, error };
        }, "Failed to mark all notifications as read");

        if (result.success) {
          await refreshNotifications();
        } else if (result.error) {
          setError(formatErrorMessage(result.error));
        }
      } catch (err) {
        setError("Failed to mark all notifications as read");
      }
    },
    [isAuthenticated, user, supabase, refreshNotifications]
  );

  /**
   * Clear all notifications
   */
  const clearNotifications = useCallback(() => {
    setNotifications([]);
  }, []);

  /**
   * Get unread count
   */
  const getUnreadCount = useCallback(() => {
    return persistentNotifications.filter(n => !n.read_status).length;
  }, [persistentNotifications]);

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
 * Hook to access notification context
 * @throws Error if used outside of NotificationProvider
 */
export function useNotification(): NotificationContextType {
  const context = useContext(NotificationContext);
  if (context === undefined) {
    throw new Error("useNotification must be used within a NotificationProvider");
  }
  return context;
}

/**
 * Convenience hook for showing success notification
 */
export function useSuccessNotification() {
  const { addNotification } = useNotification();
  return (message: string, duration = 3000) => {
    addNotification({ message, type: "success", duration });
  };
}

/**
 * Convenience hook for showing error notification
 */
export function useErrorNotification() {
  const { addNotification } = useNotification();
  return (message: string, duration = 4000) => {
    addNotification({ message, type: "error", duration });
  };
}

/**
 * Convenience hook for showing warning notification
 */
export function useWarningNotification() {
  const { addNotification } = useNotification();
  return (message: string, duration = 3500) => {
    addNotification({ message, type: "warning", duration });
  };
}

/**
 * Convenience hook for showing info notification
 */
export function useInfoNotification() {
  const { addNotification } = useNotification();
  return (message: string, duration = 3000) => {
    addNotification({ message, type: "info", duration });
  };
}