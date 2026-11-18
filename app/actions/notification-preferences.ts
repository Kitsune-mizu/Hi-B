"use server";

import { createClient } from "@/lib/supabase/server";

import {
  errorResponse,
  successResponse,
  ERROR_CODES,
  type ActionResponse,
} from "@/lib/server-action-response";

export interface NotificationPreferences {
  id: string;
  user_id: string;

  // Email notifications
  email_new_order: boolean;
  email_order_confirmed: boolean;
  email_order_preparing: boolean;
  email_order_shipped: boolean;
  email_order_delivered: boolean;
  email_product_update: boolean;
  email_low_stock: boolean;
  email_promotional: boolean;

  // In-app notifications
  app_new_order: boolean;
  app_order_confirmed: boolean;
  app_order_preparing: boolean;
  app_order_shipped: boolean;
  app_order_delivered: boolean;
  app_product_update: boolean;
  app_low_stock: boolean;
  app_promotional: boolean;

  // Push notifications
  push_orders: boolean;
  push_promotions: boolean;

  // Frequency settings
  email_frequency:
    | "immediate"
    | "daily"
    | "weekly"
    | "never";

  // Communication preferences
  newsletter_subscribed: boolean;
  communication_language: string;
}

export interface Notification {
  id: string;
  user_id: string;
  title?: string;
  message: string;
  type?: string;
  category?: string;
  priority?: string;
  read_status: boolean;
  read_at?: string | null;
  created_at: string;
  link?: string | null;
}

async function getAuthenticatedUser() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  return {
    supabase,
    user,
  };
}

/**
 * Get notification preferences for the current user
 */
export async function getNotificationPreferences(): Promise<
  ActionResponse<NotificationPreferences>
> {
  try {
    const { supabase, user } =
      await getAuthenticatedUser();

    if (!user) {
      console.warn(
        "[notifications] Get preferences: User not authenticated",
      );

      return errorResponse(
        "Not authenticated",
        ERROR_CODES.UNAUTHORIZED,
      ) as ActionResponse<NotificationPreferences>;
    }

    console.log(
      "[notifications] Fetching notification preferences for user:",
      user.id,
    );

    const { data, error } = await supabase
      .from("notification_settings")
      .select("*")
      .eq("user_id", user.id)
      .single();

    // PGRST116 = no rows found
    if (error && error.code !== "PGRST116") {
      console.error(
        "[notifications] Fetch preferences error:",
        error,
      );

      return errorResponse(
        "Failed to fetch preferences",
        ERROR_CODES.DATABASE_ERROR,
      ) as ActionResponse<NotificationPreferences>;
    }

    // Create default preferences if none exist
    if (!data) {
      console.log(
        "[notifications] Creating default notification preferences",
      );

      const {
        data: newData,
        error: insertError,
      } = await supabase
        .from("notification_settings")
        .insert({
          user_id: user.id,
        })
        .select()
        .single();

      if (insertError || !newData) {
        console.error(
          "[notifications] Insert preferences error:",
          insertError,
        );

        return errorResponse(
          "Failed to create preferences",
          ERROR_CODES.DATABASE_ERROR,
        ) as ActionResponse<NotificationPreferences>;
      }

      return successResponse(
        newData as NotificationPreferences,
      );
    }

    return successResponse(
      data as NotificationPreferences,
    );
  } catch (error) {
    console.error(
      "[notifications] Get preferences exception:",
      error,
    );

    return errorResponse(
      "Failed to fetch preferences",
      ERROR_CODES.INTERNAL_ERROR,
    ) as ActionResponse<NotificationPreferences>;
  }
}

/**
 * Update notification preferences
 */
export async function updateNotificationPreferences(
  updates: Partial<NotificationPreferences>,
): Promise<ActionResponse<NotificationPreferences>> {
  try {
    const { supabase, user } =
      await getAuthenticatedUser();

    if (!user) {
      console.warn(
        "[notifications] Update preferences: User not authenticated",
      );

      return errorResponse(
        "Not authenticated",
        ERROR_CODES.UNAUTHORIZED,
      ) as ActionResponse<NotificationPreferences>;
    }

    console.log(
      "[notifications] Updating notification preferences for user:",
      user.id,
    );

    // Remove protected fields
    const {
      user_id: _userId,
      id: _id,
      ...safeUpdates
    } = updates as Partial<NotificationPreferences> & {
      user_id?: string;
      id?: string;
    };

    const { data, error } = await supabase
      .from("notification_settings")
      .update(safeUpdates)
      .eq("user_id", user.id)
      .select()
      .single();

    if (error || !data) {
      console.error(
        "[notifications] Update preferences error:",
        error,
      );

      return errorResponse(
        "Failed to update preferences",
        ERROR_CODES.DATABASE_ERROR,
      ) as ActionResponse<NotificationPreferences>;
    }

    console.log(
      "[notifications] Preferences updated successfully",
    );

    return successResponse(
      data as NotificationPreferences,
    );
  } catch (error) {
    console.error(
      "[notifications] Update preferences exception:",
      error,
    );

    return errorResponse(
      "Failed to update preferences",
      ERROR_CODES.INTERNAL_ERROR,
    ) as ActionResponse<NotificationPreferences>;
  }
}

/**
 * Get user notifications with pagination
 */
export async function getUserNotifications(
  limit: number = 20,
  offset: number = 0,
): Promise<ActionResponse<Notification[]>> {
  try {
    const { supabase, user } =
      await getAuthenticatedUser();

    if (!user) {
      console.warn(
        "[notifications] Get notifications: User not authenticated",
      );

      return errorResponse(
        "Not authenticated",
        ERROR_CODES.UNAUTHORIZED,
      ) as ActionResponse<Notification[]>;
    }

    const safeLimit = Math.min(
      Math.max(limit, 1),
      100,
    );

    const safeOffset = Math.max(offset, 0);

    console.log(
      "[notifications] Fetching notifications for user:",
      user.id,
      "limit:",
      safeLimit,
      "offset:",
      safeOffset,
    );

    const { data, error } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", {
        ascending: false,
      })
      .range(
        safeOffset,
        safeOffset + safeLimit - 1,
      );

    if (error) {
      console.error(
        "[notifications] Fetch notifications error:",
        error,
      );

      return errorResponse(
        "Failed to fetch notifications",
        ERROR_CODES.DATABASE_ERROR,
      ) as ActionResponse<Notification[]>;
    }

    console.log(
      "[notifications] Fetched",
      data?.length || 0,
      "notifications",
    );

    return successResponse(
      (data || []) as Notification[],
    );
  } catch (error) {
    console.error(
      "[notifications] Get notifications exception:",
      error,
    );

    return errorResponse(
      "Failed to fetch notifications",
      ERROR_CODES.INTERNAL_ERROR,
    ) as ActionResponse<Notification[]>;
  }
}

/**
 * Toggle notification read status
 */
export async function markNotificationAsRead(
  notificationId: string,
): Promise<ActionResponse<{ success: true }>> {
  try {
    const { supabase, user } =
      await getAuthenticatedUser();

    if (!user) {
      console.warn(
        "[notifications] Mark read: User not authenticated",
      );

      return errorResponse(
        "Not authenticated",
        ERROR_CODES.UNAUTHORIZED,
      ) as ActionResponse<{ success: true }>;
    }

    if (
      !notificationId ||
      typeof notificationId !== "string"
    ) {
      return errorResponse(
        "Invalid notification ID",
        ERROR_CODES.VALIDATION_ERROR,
      ) as ActionResponse<{ success: true }>;
    }

    console.log(
      "[notifications] Toggling notification read status:",
      notificationId,
    );

    const {
      data: existingNotification,
      error: fetchError,
    } = await supabase
      .from("notifications")
      .select("read_status")
      .eq("id", notificationId)
      .eq("user_id", user.id)
      .single();

    if (fetchError || !existingNotification) {
      console.error(
        "[notifications] Fetch notification error:",
        fetchError,
      );

      return errorResponse(
        "Notification not found",
        ERROR_CODES.NOT_FOUND,
      ) as ActionResponse<{ success: true }>;
    }

    const newReadStatus =
      !existingNotification.read_status;

    const { error } = await supabase
      .from("notifications")
      .update({
        read_status: newReadStatus,
        read_at: newReadStatus
          ? new Date().toISOString()
          : null,
      })
      .eq("id", notificationId)
      .eq("user_id", user.id);

    if (error) {
      console.error(
        "[notifications] Toggle read status error:",
        error,
      );

      return errorResponse(
        "Failed to update notification",
        ERROR_CODES.DATABASE_ERROR,
      ) as ActionResponse<{ success: true }>;
    }

    console.log(
      "[notifications] Notification read status updated",
    );

    return successResponse({
      success: true,
    });
  } catch (error) {
    console.error(
      "[notifications] Mark read exception:",
      error,
    );

    return errorResponse(
      "Failed to update notification",
      ERROR_CODES.INTERNAL_ERROR,
    ) as ActionResponse<{ success: true }>;
  }
}

/**
 * Mark all notifications as read
 */
export async function markAllNotificationsAsRead(): Promise<
  ActionResponse<{ count: number }>
> {
  try {
    const { supabase, user } =
      await getAuthenticatedUser();

    if (!user) {
      console.warn(
        "[notifications] Mark all read: User not authenticated",
      );

      return errorResponse(
        "Not authenticated",
        ERROR_CODES.UNAUTHORIZED,
      ) as ActionResponse<{ count: number }>;
    }

    console.log(
      "[notifications] Marking all notifications as read for user:",
      user.id,
    );

    const now = new Date().toISOString();

    const { data, error } = await supabase
      .from("notifications")
      .update({
        read_status: true,
        read_at: now,
      })
      .eq("user_id", user.id)
      .eq("read_status", false)
      .select("id");

    if (error) {
      console.error(
        "[notifications] Mark all read error:",
        error,
      );

      return errorResponse(
        "Failed to update notifications",
        ERROR_CODES.DATABASE_ERROR,
      ) as ActionResponse<{ count: number }>;
    }

    const count = data?.length || 0;

    console.log(
      "[notifications] Marked",
      count,
      "notifications as read",
    );

    return successResponse({
      count,
    });
  } catch (error) {
    console.error(
      "[notifications] Mark all read exception:",
      error,
    );

    return errorResponse(
      "Failed to update notifications",
      ERROR_CODES.INTERNAL_ERROR,
    ) as ActionResponse<{ count: number }>;
  }
}

/**
 * Delete notification
 */
export async function deleteNotification(
  notificationId: string,
): Promise<ActionResponse<{ success: true }>> {
  try {
    const { supabase, user } =
      await getAuthenticatedUser();

    if (!user) {
      console.warn(
        "[notifications] Delete notification: User not authenticated",
      );

      return errorResponse(
        "Not authenticated",
        ERROR_CODES.UNAUTHORIZED,
      ) as ActionResponse<{ success: true }>;
    }

    if (
      !notificationId ||
      typeof notificationId !== "string"
    ) {
      return errorResponse(
        "Invalid notification ID",
        ERROR_CODES.VALIDATION_ERROR,
      ) as ActionResponse<{ success: true }>;
    }

    console.log(
      "[notifications] Deleting notification:",
      notificationId,
    );

    const { error } = await supabase
      .from("notifications")
      .delete()
      .eq("id", notificationId)
      .eq("user_id", user.id);

    if (error) {
      console.error(
        "[notifications] Delete error:",
        error,
      );

      return errorResponse(
        "Failed to delete notification",
        ERROR_CODES.DATABASE_ERROR,
      ) as ActionResponse<{ success: true }>;
    }

    console.log(
      "[notifications] Notification deleted",
    );

    return successResponse({
      success: true,
    });
  } catch (error) {
    console.error(
      "[notifications] Delete exception:",
      error,
    );

    return errorResponse(
      "Failed to delete notification",
      ERROR_CODES.INTERNAL_ERROR,
    ) as ActionResponse<{ success: true }>;
  }
}

/**
 * Clear all notifications
 */
export async function clearAllNotifications(): Promise<
  ActionResponse<{ count: number }>
> {
  try {
    const { supabase, user } =
      await getAuthenticatedUser();

    if (!user) {
      console.warn(
        "[notifications] Clear all: User not authenticated",
      );

      return errorResponse(
        "Not authenticated",
        ERROR_CODES.UNAUTHORIZED,
      ) as ActionResponse<{ count: number }>;
    }

    console.log(
      "[notifications] Clearing all notifications for user:",
      user.id,
    );

    const { data, error } = await supabase
      .from("notifications")
      .delete()
      .eq("user_id", user.id)
      .select("id");

    if (error) {
      console.error(
        "[notifications] Clear all error:",
        error,
      );

      return errorResponse(
        "Failed to clear notifications",
        ERROR_CODES.DATABASE_ERROR,
      ) as ActionResponse<{ count: number }>;
    }

    const count = data?.length || 0;

    console.log(
      "[notifications] Cleared",
      count,
      "notifications",
    );

    return successResponse({
      count,
    });
  } catch (error) {
    console.error(
      "[notifications] Clear all exception:",
      error,
    );

    return errorResponse(
      "Failed to clear notifications",
      ERROR_CODES.INTERNAL_ERROR,
    ) as ActionResponse<{ count: number }>;
  }
}