"use server";

import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";
import {
  createOrderConfirmedNotification,
  createOrderPreparingNotification,
  createOrderShippedNotification,
  createOrderDeliveredNotification,
  createOrderCancelledByAdminNotification,
  createOrderCancelRejectedNotification,
  parseCancelReason,
} from "@/lib/helpers/notification-helpers";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Check if user is admin
    const { data: userData, error: userError } = await supabase
      .from("users")
      .select("role")
      .eq("id", user.id)
      .single();

    if (userError || userData?.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await params;
    const body = await request.json();
    const { status, cancel_reason, reject_reason, restore_status } = body;

    // Prevent admins from manually setting the user-only status
    if (status === "canceled_request") {
      return NextResponse.json(
        { error: "Invalid status: canceled_request is user-initiated only." },
        { status: 400 },
      );
    }

    const { data: existingOrder, error: existingError } = await supabase
      .from("orders")
      .select("*, user_id")
      .eq("id", id)
      .single();

    if (existingError || !existingOrder) {
      return NextResponse.json(
        { error: "Order not found" },
        { status: 404 },
      );
    }

    const targetStatus = status || existingOrder.status;
    const notificationReason =
      typeof cancel_reason === "string" && cancel_reason.trim().length > 0
        ? cancel_reason.trim()
        : "Order cancelled by admin.";

    let approvedCancelReason = notificationReason;
    if (existingOrder.status === "canceled_request") {
      const parsed = await parseCancelReason(existingOrder.cancel_reason);
      approvedCancelReason = parsed.reason || notificationReason;
    }

    const updatePayload: Record<string, unknown> = { status: targetStatus };

    if (targetStatus === "cancelled") {
      updatePayload.cancel_reason = approvedCancelReason;
    }

    if (typeof reject_reason === "string" && reject_reason.trim().length > 0) {
      updatePayload.cancel_reason = reject_reason.trim();
    }

    if (typeof restore_status === "string") {
      updatePayload.status = restore_status;
    }

    const { data: updatedOrder, error: updateError } = await supabase
      .from("orders")
      .update(updatePayload)
      .eq("id", id)
      .select()
      .single();

    if (updateError) throw updateError;

    if (updatedOrder) {
      if (existingOrder.status === "canceled_request" && targetStatus === "cancelled") {
        const parsed = await parseCancelReason(existingOrder.cancel_reason);
        const currentReason = parsed.reason || notificationReason;
        await createOrderCancelledByAdminNotification(
          updatedOrder.user_id,
          id,
          currentReason,
        );
      } else if (
        existingOrder.status === "canceled_request" &&
        typeof restore_status === "string"
      ) {
        const rejectionText =
          typeof reject_reason === "string" && reject_reason.trim().length > 0
            ? reject_reason.trim()
            : "Your cancellation request was rejected.";

        await createOrderCancelRejectedNotification(
          updatedOrder.user_id,
          id,
          rejectionText,
        );
      } else {
        switch (targetStatus) {
          case "confirmed":
            await createOrderConfirmedNotification(
              updatedOrder.user_id,
              id,
              updatedOrder.total_price,
            );
            break;
          case "preparing":
            await createOrderPreparingNotification(updatedOrder.user_id, id);
            break;
          case "shipped":
            await createOrderShippedNotification(updatedOrder.user_id, id);
            break;
          case "delivered":
            await createOrderDeliveredNotification(updatedOrder.user_id, id);
            break;
          case "cancelled":
            await createOrderCancelledByAdminNotification(
              updatedOrder.user_id,
              id,
              notificationReason,
            );
            break;
          default:
            if (updatedOrder.status !== "canceled_request") {
              await supabase.from("notifications").insert({
                user_id: updatedOrder.user_id,
                message: `Order status updated to ${targetStatus}`,
                type: "order_status",
                link: `/account/orders/${id}`,
              });
            }
        }
      }
    }

    return NextResponse.json(updatedOrder);
  } catch (error) {
    console.error("Update order status error:", error);
    return NextResponse.json(
      { error: "Failed to update order status" },
      { status: 500 },
    );
  }
}
