"use server";

import { NextResponse } from "next/server";
import { requireUserApiSession } from "@/lib/supabase/auth-session";
import { requireAdminApiSession } from "@/lib/supabase/admin-auth";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await requireUserApiSession();
    if (!auth.ok) {
      return auth.response;
    }

    const { supabase, user } = auth;
    const { id } = await params;

    const { data: userData } = await supabase
      .from("users")
      .select("role")
      .eq("id", user.id)
      .single();

    const isAdmin = userData?.role === "admin";

    if (isAdmin) {
      const adminAuth = await requireAdminApiSession("orders");
      if (!adminAuth.ok) return adminAuth.response;
    }

    if (!isAdmin) {
      const { data: orderOwner, error: ownerError } = await supabase
        .from("orders")
        .select("id")
        .eq("id", id)
        .eq("user_id", user.id)
        .single();

      if (ownerError || !orderOwner) {
        return NextResponse.json(
          { error: "Order not found" },
          { status: 404 },
        );
      }
    }

    // Keep this read on the caller's Auth JWT. RLS checks the bound
    // administrator session for cross-account order access.
    const { data: items, error: itemsError } = await supabase
      .from("order_items")
      .select(
        `
        id,
        quantity,
        price,
        product_id,
        product_name_snapshot,
        products(id, name)
        `,
      )
      .eq("order_id", id);

    if (itemsError) {
      throw itemsError;
    }

    const formattedItems =
      items?.map((item: any) => ({
        id: item.id,
        quantity: item.quantity,
        price: parseFloat(item.price),
        product_id: item.product_id,
        product_name:
          item.product_name_snapshot ||
          item.products?.name ||
          "Unknown Product",
      })) || [];

    return NextResponse.json({
      items: formattedItems,
    });
  } catch (error) {
    console.error("Error fetching order details:", error);
    return NextResponse.json(
      { error: "Failed to fetch order details" },
      { status: 500 },
    );
  }
}
