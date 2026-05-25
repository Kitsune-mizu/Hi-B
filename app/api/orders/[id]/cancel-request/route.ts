"use server";

import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";
import {
  notifyAdminsOrderCancelRequest,
  createNotification,
} from "@/lib/helpers/notification-helpers";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { id } = await params;

    const body = await request.json();

    const reason =
      typeof body.reason === "string" &&
      body.reason.trim().length > 0
        ? body.reason.trim()
        : "Customer requested order cancellation.";

    const { data: order, error: orderError } = await supabase
      .from("orders")
      .select("id, status")
      .eq("id", id)
      .eq("user_id", user.id)
      .single();

    if (orderError || !order) {
      return NextResponse.json(
        { error: "Order not found or access denied" },
        { status: 404 },
      );
    }

    if (!["pending", "confirmed"].includes(order.status)) {
      return NextResponse.json(
        {
          error:
            "Order cannot be cancelled at this stage. Please contact support.",
        },
        { status: 400 },
      );
    }

    const cancelMeta = JSON.stringify({
      from: order.status,
      reason,
    });

    const { error: updateError } = await supabase
      .from("orders")
      .update({
        status: "canceled_request",
        cancel_reason: cancelMeta,
      })
      .eq("id", id);

    if (updateError) {
      throw updateError;
    }

    const { data: customerProfile } = await supabase
      .from("users")
      .select("name")
      .eq("id", user.id)
      .single();

    await notifyAdminsOrderCancelRequest(
      id,
      customerProfile?.name || "Customer",
      reason,
    );

    await createNotification({
      userId: user.id,
      type: "order_cancelled",
      message: `Your cancellation request was sent. Reason: ${reason}`,
      link: `/account/orders/${id}`,
    });

    return NextResponse.json({
      success: true,
    });
  } catch (error) {
    console.error("Cancel request error:", error);

    return NextResponse.json(
      {
        error: "Failed to submit cancellation request",
      },
      { status: 500 },
    );
  }
}