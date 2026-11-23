"use server";

import { getAuthenticatedUserSession } from "@/lib/supabase/auth-session";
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

async function getAuthenticatedNotificationUser(
  notificationId: string,
) {
  const auth = await getAuthenticatedUserSession();

  if (!auth.ok) {
    return {
      error: errorResponse(
        auth.reason === "unverified"
          ? "Please verify your email address"
          : "Not authenticated",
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
    supabase: auth.supabase,
    user: auth.user,
  };
}

interface NotificationPreferences {
  id: string;
  user_id: string;

  email_new_order: boolean | null;
  email_order_confirmed: boolean | null;
  email_order_preparing: boolean | null;
  email_order_shipped: boolean | null;
  email_order_delivered: boolean | null;
  email_product_update: boolean | null;
  email_low_stock: boolean | null;
  email_promotional: boolean | null;

  app_new_order: boolean | null;
  app_order_confirmed: boolean | null;
  app_order_preparing: boolean | null;
  app_order_shipped: boolean | null;
  app_order_delivered: boolean | null;
  app_product_update: boolean | null;
  app_low_stock: boolean | null;
  app_promotional: boolean | null;

  push_orders: boolean | null;
  push_promotions: boolean | null;

  email_frequency:
    | "immediate"
    | "daily"
    | "weekly"
    | "never"
    | null;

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
    const auth = await getAuthenticatedUserSession();

    if (!auth.ok) {
      return errorResponse(
        auth.reason === "unverified"
          ? "Please verify your email address"
          : "Not authenticated",
        ERROR_CODES.UNAUTHORIZED,
      ) as ActionResponse<NotificationPreferences>;
    }

    const { supabase, user } = auth;

    const { data, error } = await supabase
      .from("notification_settings")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle();

    if (error) {
      console.error("[notifications] Fetch preferences error:", error);
      return errorResponse(
        "Failed to fetch preferences",
        ERROR_CODES.DATABASE_ERROR,
      ) as ActionResponse<NotificationPreferences>;
    }

    if (data) {
      return successResponse(data as NotificationPreferences);
    }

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
      console.error("[notifications] Insert preferences error:", insertError);
      return errorResponse(
        "Failed to create preferences",
        ERROR_CODES.DATABASE_ERROR,
      ) as ActionResponse<NotificationPreferences>;
    }

    return successResponse(newData as NotificationPreferences);
  } catch (error) {
    console.error("[notifications] Get preferences exception:", error);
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
    const auth = await getAuthenticatedUserSession();

    if (!auth.ok) {
      return errorResponse(
        auth.reason === "unverified"
          ? "Please verify your email address"
          : "Not authenticated",
        ERROR_CODES.UNAUTHORIZED,
      ) as ActionResponse<NotificationPreferences>;
    }

    const { supabase, user } = auth;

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
      console.error("[notifications] Update preferences error:", error);
      return errorResponse(
        "Failed to update preferences",
        ERROR_CODES.DATABASE_ERROR,
      ) as ActionResponse<NotificationPreferences>;
    }

    if (data) {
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

    return successResponse(insertedData as NotificationPreferences);
  } catch (error) {
    console.error("[notifications] Update preferences exception:", error);
    return errorResponse(
      "Failed to update preferences",
      ERROR_CODES.INTERNAL_ERROR,
    ) as ActionResponse<NotificationPreferences>;
  }
}

export async function getUserNotifications(
  limit: number = 20,
  offset: number = 0,
): Promise<ActionResponse<Notification[]>> {
  try {
    const auth = await getAuthenticatedUserSession();

    if (!auth.ok) {
      return errorResponse(
        auth.reason === "unverified"
          ? "Please verify your email address"
          : "Not authenticated",
        ERROR_CODES.UNAUTHORIZED,
      ) as ActionResponse<Notification[]>;
    }

    const { supabase, user } = auth;

    const safeLimit = Math.min(Math.max(limit, 1), 100);
    const safeOffset = Math.max(offset, 0);

    const { data, error } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .range(safeOffset, safeOffset + safeLimit - 1);

    if (error) {
      console.error("[notifications] Fetch notifications error:", error);
      return errorResponse(
        "Failed to fetch notifications",
        ERROR_CODES.DATABASE_ERROR,
      ) as ActionResponse<Notification[]>;
    }

    return successResponse((data || []) as Notification[]);
  } catch (error) {
    console.error("[notifications] Get notifications exception:", error);
    return errorResponse(
      "Failed to fetch notifications",
      ERROR_CODES.INTERNAL_ERROR,
    ) as ActionResponse<Notification[]>;
  }
}

export async function markNotificationAsRead(
  notificationId: string,
): Promise<ActionResponse<{ success: true }>> {
  try {
    const authResult =
      await getAuthenticatedNotificationUser(notificationId);

    if ("error" in authResult && authResult.error !== undefined) {
      return authResult.error;
    }

    const { supabase, user } = authResult;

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
      return errorResponse(
        "Notification not found",
        ERROR_CODES.NOT_FOUND,
      ) as ActionResponse<{ success: true }>;
    }

    const newReadStatus = !existingNotification.read_status;

    const { error } = await supabase
      .from("notifications")
      .update({
        read_status: newReadStatus,
        read_at: newReadStatus ? new Date().toISOString() : null,
      })
      .eq("id", notificationId)
      .eq("user_id", user.id);

    if (error) {
      console.error("[notifications] Toggle read status error:", error);
      return errorResponse(
        "Failed to update notification",
        ERROR_CODES.DATABASE_ERROR,
      ) as ActionResponse<{ success: true }>;
    }

    return successResponse({ success: true });
  } catch (error) {
    console.error("[notifications] Mark read exception:", error);
    return errorResponse(
      "Failed to update notification",
      ERROR_CODES.INTERNAL_ERROR,
    ) as ActionResponse<{ success: true }>;
  }
}

export async function markAllNotificationsAsRead(): Promise<
  ActionResponse<{ count: number }>
> {
  try {
    const auth = await getAuthenticatedUserSession();

    if (!auth.ok) {
      return errorResponse(
        auth.reason === "unverified"
          ? "Please verify your email address"
          : "Not authenticated",
        ERROR_CODES.UNAUTHORIZED,
      ) as ActionResponse<{ count: number }>;
    }

    const { supabase, user } = auth;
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
      console.error("[notifications] Mark all read error:", error);
      return errorResponse(
        "Failed to update notifications",
        ERROR_CODES.DATABASE_ERROR,
      ) as ActionResponse<{ count: number }>;
    }

    return successResponse({ count: data?.length || 0 });
  } catch (error) {
    console.error("[notifications] Mark all read exception:", error);
    return errorResponse(
      "Failed to update notifications",
      ERROR_CODES.INTERNAL_ERROR,
    ) as ActionResponse<{ count: number }>;
  }
}

export async function deleteNotification(
  notificationId: string,
): Promise<ActionResponse<{ success: true }>> {
  try {
    const authResult =
      await getAuthenticatedNotificationUser(notificationId);

    if ("error" in authResult && authResult.error !== undefined) {
      return authResult.error;
    }

    const { supabase, user } = authResult;

    const { error } = await supabase
      .from("notifications")
      .delete()
      .eq("id", notificationId)
      .eq("user_id", user.id);

    if (error) {
      console.error("[notifications] Delete error:", error);
      return errorResponse(
        "Failed to delete notification",
        ERROR_CODES.DATABASE_ERROR,
      ) as ActionResponse<{ success: true }>;
    }

    return successResponse({ success: true });
  } catch (error) {
    console.error("[notifications] Delete exception:", error);
    return errorResponse(
      "Failed to delete notification",
      ERROR_CODES.INTERNAL_ERROR,
    ) as ActionResponse<{ success: true }>;
  }
}

export async function clearAllNotifications(): Promise<
  ActionResponse<{ count: number }>
> {
  try {
    const auth = await getAuthenticatedUserSession();

    if (!auth.ok) {
      return errorResponse(
        auth.reason === "unverified"
          ? "Please verify your email address"
          : "Not authenticated",
        ERROR_CODES.UNAUTHORIZED,
      ) as ActionResponse<{ count: number }>;
    }

    const { supabase, user } = auth;

    const { data, error } = await supabase
      .from("notifications")
      .delete()
      .eq("user_id", user.id)
      .select("id");

    if (error) {
      console.error("[notifications] Clear all error:", error);
      return errorResponse(
        "Failed to clear notifications",
        ERROR_CODES.DATABASE_ERROR,
      ) as ActionResponse<{ count: number }>;
    }

    return successResponse({ count: data?.length || 0 });
  } catch (error) {
    console.error("[notifications] Clear all exception:", error);
    return errorResponse(
      "Failed to clear notifications",
      ERROR_CODES.INTERNAL_ERROR,
    ) as ActionResponse<{ count: number }>;
  }
}
