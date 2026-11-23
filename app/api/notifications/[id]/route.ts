import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUserSession } from "@/lib/supabase/auth-session";

/**
 * PATCH /api/notifications/[id] - Mark as read/unread
 * DELETE /api/notifications/[id] - Delete notification
 */

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await getAuthenticatedUserSession();

    if (!auth.ok) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { supabase, user } = auth;
    const { id } = await params;

    const body = await request.json();
    const { read_status } = body;

    if (typeof read_status !== "boolean") {
      return NextResponse.json(
        { error: "read_status must be a boolean" },
        { status: 400 },
      );
    }

    const { data, error } = await supabase
      .from("notifications")
      .update({
        read_status,
        read_at: read_status ? new Date().toISOString() : null,
      })
      .eq("id", id)
      .eq("user_id", user.id)
      .select()
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: "Notification not found" },
        { status: 404 },
      );
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error("[v0] Update notification error:", error);
    return NextResponse.json(
      { error: "Failed to update notification" },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await getAuthenticatedUserSession();

    if (!auth.ok) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { supabase, user } = auth;
    const { id } = await params;

    const { data: notification } = await supabase
      .from("notifications")
      .select("id")
      .eq("id", id)
      .eq("user_id", user.id)
      .single();

    if (!notification) {
      return NextResponse.json(
        { error: "Notification not found" },
        { status: 404 },
      );
    }

    const { error } = await supabase
      .from("notifications")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      message: "Notification deleted",
    });
  } catch (error) {
    console.error("[v0] Error deleting notification:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
