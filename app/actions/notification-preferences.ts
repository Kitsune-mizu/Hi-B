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

type AuthenticatedSession = Extract<
  Awaited<ReturnType<typeof getAuthenticatedUserSession>>,
  { ok: true }
>;

type NotificationSupabase = AuthenticatedSession["supabase"];
type NotificationUser = AuthenticatedSession["user"];

async function withNotificationSession<T>(
  actionLabel: string,
  fallbackError: string,
  handler: (
    supabase: NotificationSupabase,
    user: NotificationUser,
  ) => Promise<ActionResponse<T>>,
): Promise<ActionResponse<T>> {
  try {
    const auth = await getAuthenticatedUserSession();

    if (!auth.ok) {
      return errorResponse(
        auth.reason === "unverified"
          ? "Please verify your email address"
          : "Not authenticated",
        ERROR_CODES.UNAUTHORIZED,
      );
    }

    return await handler(auth.supabase, auth.user);
  } catch (error) {
    console.error(`[notifications] ${actionLabel} exception:`, error);
    return errorResponse(fallbackError, ERROR_CODES.INTERNAL_ERROR);
  }
}

function isValidNotificationId(notificationId: string): boolean {
  return Boolean(notificationId) && typeof notificationId === "string";
}

export async function getUserNotifications(
  limit: number = 20,
  offset: number = 0,
): Promise<ActionResponse<Notification[]>> {
  return withNotificationSession(
    "Get notifications",
    "Failed to fetch notifications",
    async (supabase, user) => {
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
        );
      }

      return successResponse((data || []) as Notification[]);
    },
  );
}

export async function markNotificationAsRead(
  notificationId: string,
): Promise<ActionResponse<{ success: true }>> {
  return withNotificationSession(
    "Mark read",
    "Failed to update notification",
    async (supabase, user) => {
      if (!isValidNotificationId(notificationId)) {
        return errorResponse(
          "Invalid notification ID",
          ERROR_CODES.VALIDATION_ERROR,
        );
      }

      const { data: existingNotification, error: fetchError } = await supabase
        .from("notifications")
        .select("read_status")
        .eq("id", notificationId)
        .eq("user_id", user.id)
        .single();

      if (fetchError || !existingNotification) {
        return errorResponse("Notification not found", ERROR_CODES.NOT_FOUND);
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
        );
      }

      return successResponse({ success: true });
    },
  );
}

export async function markAllNotificationsAsRead(): Promise<
  ActionResponse<{ count: number }>
> {
  return withNotificationSession(
    "Mark all read",
    "Failed to update notifications",
    async (supabase, user) => {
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
        );
      }

      return successResponse({ count: data?.length || 0 });
    },
  );
}

export async function deleteNotification(
  notificationId: string,
): Promise<ActionResponse<{ success: true }>> {
  return withNotificationSession(
    "Delete",
    "Failed to delete notification",
    async (supabase, user) => {
      if (!isValidNotificationId(notificationId)) {
        return errorResponse(
          "Invalid notification ID",
          ERROR_CODES.VALIDATION_ERROR,
        );
      }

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
        );
      }

      return successResponse({ success: true });
    },
  );
}

export async function clearAllNotifications(): Promise<
  ActionResponse<{ count: number }>
> {
  return withNotificationSession(
    "Clear all",
    "Failed to clear notifications",
    async (supabase, user) => {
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
        );
      }

      return successResponse({ count: data?.length || 0 });
    },
  );
}
