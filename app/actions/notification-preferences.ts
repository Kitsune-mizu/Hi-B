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
