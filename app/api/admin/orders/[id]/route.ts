"use server";

import { NextResponse } from "next/server";
import { getAuthenticatedAdminSession } from "@/lib/supabase/admin-auth";

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await getAuthenticatedAdminSession();

    if (!auth.ok) {
      const isUnauthenticated =
        auth.reason === "unauthenticated";

      return NextResponse.json(
        {
          error: isUnauthenticated
            ? "Unauthorized"
            : "Forbidden",
        },
        {
          status: isUnauthenticated ? 401 : 403,
        },
      );
    }

    const { supabase } = auth;

    const { id } = await params;

    const { data: order, error: orderError } = await supabase
      .from("orders")
      .select("status")
      .eq("id", id)
      .single();

    if (orderError || !order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    if (!["delivered", "cancelled"].includes(order.status)) {
      return NextResponse.json(
        {
          error:
            "Only delivered or cancelled orders can be deleted from admin.",
        },
        { status: 400 },
      );
    }

    const { error: deleteError } = await supabase
      .from("orders")
      .delete()
      .eq("id", id);

    if (deleteError) {
      throw deleteError;
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Delete admin order error:", error);
    return NextResponse.json(
      { error: "Failed to delete order" },
      { status: 500 },
    );
  }
}
