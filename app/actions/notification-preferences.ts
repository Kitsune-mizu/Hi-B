"use server";

import { createClient } from "@/lib/supabase/server";

import {
  errorResponse,
  successResponse,
  ERROR_CODES,
  type ActionResponse,
} from "@/lib/server-action-response";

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

async function getAuthenticatedNotificationUser(
  notificationId: string,
  action: "Mark read" | "Delete notification",
) {
  const { supabase, user } =
    await getAuthenticatedUser();

  if (!user) {
    console.warn(
      `[notifications] ${action}: User not authenticated`,
    );

    return {
      error: errorResponse(
        "Not authenticated",
        ERROR_CODES.UNAUTHORIZED,
      ) as ActionResponse<{ success: true }>,
    };
  }

  if (
    !notificationId ||
    typeof notificationId !== "string"
  ) {
    return {
      error: errorResponse(
        "Invalid notification ID",
        ERROR_CODES.VALIDATION_ERROR,
      ) as ActionResponse<{ success: true }>,
    };
  }

  return {
    supabase,
    user,
  };
}

interface NotificationPreferences {
  id: string;
  user_id: string;

  // Email notifications
  email_new_order: boolean | null;
  email_order_confirmed: boolean | null;
  email_order_preparing: boolean | null;
  email_order_shipped: boolean | null;
  email_order_delivered: boolean | null;
  email_product_update: boolean | null;
  email_low_stock: boolean | null;
  email_promotional: boolean | null;

  // In-app notifications
  app_new_order: boolean | null;
  app_order_confirmed: boolean | null;
  app_order_preparing: boolean | null;
  app_order_shipped: boolean | null;
  app_order_delivered: boolean | null;
  app_product_update: boolean | null;
  app_low_stock: boolean | null;
  app_promotional: boolean | null;

  // Push notifications
  push_orders: boolean | null;
  push_promotions: boolean | null;

  // Frequency settings
  email_frequency:
    | "immediate"
    | "daily"
    | "weekly"
    | "never"
    | null;

  // Communication preferences
  newsletter_subscribed: boolean | null;
  communication_language: string | null;
}

type BooleanPreferenceKey =
  | "email_new_order"
  | "email_order_confirmed"
  | "email_order_preparing"
  | "email_order_shipped"
  | "email_order_delivered"
  | "email_product_update"
  | "email_low_stock"
  | "email_promotional"
  | "app_new_order"
  | "app_order_confirmed"
  | "app_order_preparing"
  | "app_order_shipped"
  | "app_order_delivered"
  | "app_product_update"
  | "app_low_stock"
  | "app_promotional"
  | "push_orders"
  | "push_promotions"
  | "newsletter_subscribed";

type PreferenceUpdateKey =
  | BooleanPreferenceKey
  | "email_frequency"
  | "communication_language";

type NotificationPreferenceUpdates = Partial<
  Pick<NotificationPreferences, PreferenceUpdateKey>
>;

const booleanPreferenceKeys: BooleanPreferenceKey[] = [
  "email_new_order",
  "email_order_confirmed",
  "email_order_preparing",
  "email_order_shipped",
  "email_order_delivered",
  "email_product_update",
  "email_low_stock",
  "email_promotional",
  "app_new_order",
  "app_order_confirmed",
  "app_order_preparing",
  "app_order_shipped",
  "app_order_delivered",
  "app_product_update",
  "app_low_stock",
  "app_promotional",
  "push_orders",
  "push_promotions",
  "newsletter_subscribed",
];

const emailFrequencies = ["immediate", "daily", "weekly", "never"] as const;

function getSafePreferenceUpdates(
  updates: NotificationPreferenceUpdates,
): NotificationPreferenceUpdates | null {
  if (!updates || typeof updates !== "object" || Array.isArray(updates)) {
    return null;
  }

  const safeUpdates: NotificationPreferenceUpdates = {};

  for (const key of booleanPreferenceKeys) {
    if (!Object.prototype.hasOwnProperty.call(updates, key)) continue;
    const value = updates[key];
    if (value !== null && typeof value !== "boolean") return null;
    safeUpdates[key] = value;
  }

  if (Object.prototype.hasOwnProperty.call(updates, "email_frequency")) {
    const value = updates.email_frequency;
    if (
      value !== null &&
      (typeof value !== "string" ||
        !(emailFrequencies as readonly string[]).includes(value))
    ) {
      return null;
    }
    safeUpdates.email_frequency = value;
  }

  if (
    Object.prototype.hasOwnProperty.call(
      updates,
      "communication_language",
    )
  ) {
    const value = updates.communication_language;
    if (value !== null && typeof value !== "string") return null;
    safeUpdates.communication_language = value;
  }

  return safeUpdates;
}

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
      .maybeSingle();

    if (error) {
      console.error(
        "[notifications] Fetch preferences error:",
        error,
      );

      return errorResponse(
        "Failed to fetch preferences",
        ERROR_CODES.DATABASE_ERROR,
      ) as ActionResponse<NotificationPreferences>;
    }

    if (data) {
      return successResponse(data as NotificationPreferences);
    }

    // Create an unset preference row; nullable columns deliberately have no defaults.
    const {
      data: newData,
      error: insertError,
    } = await supabase
      .from("notification_settings")
      .insert({ user_id: user.id })
      .select()
      .single();

    if (insertError?.code === "23505") {
      const { data: concurrentData, error: retryError } = await supabase
        .from("notification_settings")
        .select("*")
        .eq("user_id", user.id)
        .single();

      if (!retryError && concurrentData) {
        return successResponse(
          concurrentData as NotificationPreferences,
        );
      }

      console.error(
        "[notifications] Fetch preferences after concurrent creation failed:",
        retryError,
      );
      return errorResponse(
        "Failed to fetch preferences",
        ERROR_CODES.DATABASE_ERROR,
      ) as ActionResponse<NotificationPreferences>;
    }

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

    return successResponse(newData as NotificationPreferences);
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

export async function updateNotificationPreferences(
  updates: NotificationPreferenceUpdates,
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

    const safeUpdates = getSafePreferenceUpdates(updates);
    if (!safeUpdates) {
      return errorResponse(
        "Invalid notification preference value",
        ERROR_CODES.VALIDATION_ERROR,
      ) as ActionResponse<NotificationPreferences>;
    }

    if (Object.keys(safeUpdates).length === 0) {
      return errorResponse(
        "At least one preference must be provided",
        ERROR_CODES.VALIDATION_ERROR,
      ) as ActionResponse<NotificationPreferences>;
    }

    const { data, error } = await supabase
      .from("notification_settings")
      .update(safeUpdates)
      .eq("user_id", user.id)
      .select()
      .maybeSingle();

    if (error) {
      console.error(
        "[notifications] Update preferences error:",
        error,
      );

      return errorResponse(
        "Failed to update preferences",
        ERROR_CODES.DATABASE_ERROR,
      ) as ActionResponse<NotificationPreferences>;
    }

    if (data) {
      console.log(
        "[notifications] Preferences updated successfully",
      );
      return successResponse(data as NotificationPreferences);
    }

    const { data: insertedData, error: insertError } = await supabase
      .from("notification_settings")
      .insert({ user_id: user.id, ...safeUpdates })
      .select()
      .single();

    if (insertError?.code === "23505") {
      const { data: retryData, error: retryError } = await supabase
        .from("notification_settings")
        .update(safeUpdates)
        .eq("user_id", user.id)
        .select()
        .single();

      if (!retryError && retryData) {
        return successResponse(retryData as NotificationPreferences);
      }

      console.error(
        "[notifications] Concurrent preference update failed:",
        retryError,
      );
      return errorResponse(
        "Failed to update preferences",
        ERROR_CODES.DATABASE_ERROR,
      ) as ActionResponse<NotificationPreferences>;
    }

    if (insertError || !insertedData) {
      console.error(
        "[notifications] Create preferences during update failed:",
        insertError,
      );
      return errorResponse(
        "Failed to update preferences",
        ERROR_CODES.DATABASE_ERROR,
      ) as ActionResponse<NotificationPreferences>;
    }

    console.log(
      "[notifications] Preferences updated successfully",
    );

    return successResponse(insertedData as NotificationPreferences);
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
   const authResult =
      await getAuthenticatedNotificationUser(
        notificationId,
        "Mark read",
      );

    if (
      "error" in authResult &&
      authResult.error !== undefined
    ) {
      return authResult.error;
    }

    const { supabase, user } = authResult;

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
    const authResult =
      await getAuthenticatedNotificationUser(
        notificationId,
        "Delete notification",
      );

    if (
      "error" in authResult &&
      authResult.error !== undefined
    ) {
      return authResult.error;
    }

    const { supabase, user } = authResult;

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