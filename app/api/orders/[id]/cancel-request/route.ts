"use server";

import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";
import { notifyAdminsOrderCancelRequest } from "@/lib/helpers/notification-helpers";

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

    const { error: cancelError } = await supabase.rpc(
      "request_order_cancellation",
      {
        p_order_id: id,
        p_reason: reason,
      },
    );

    if (cancelError?.code === "P0002") {
      return NextResponse.json(
        { error: "Order not found or access denied" },
        { status: 404 },
      );
    }

    if (cancelError?.code === "P0001") {
      return NextResponse.json(
        { error: cancelError.message },
        { status: 400 },
      );
    }

    if (cancelError) {
      throw cancelError;
    }

    const { data: customerProfile, error: profileError } = await supabase
      .from("users")
      .select("name")
      .eq("id", user.id)
      .single();

    if (profileError) {
      console.error("Failed to load cancellation customer profile:", profileError.message);
    }

    try {
      await notifyAdminsOrderCancelRequest(
        id,
        customerProfile?.name || "Customer",
        reason,
      );
    } catch (notificationError) {
      console.error("Failed to notify admins of cancellation:", notificationError);
    }

    const { error: notificationError } = await supabase.from("notifications").insert({
      user_id: user.id,
      type: "order_cancelled",
      message: `Your cancellation request was sent. Reason: ${reason}`,
      link: `/account/orders/${id}`,
    });

    if (notificationError) {
      console.error("Failed to create cancellation notification:", notificationError.message);
    }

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