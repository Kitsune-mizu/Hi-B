"use server";

import { createAdminClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";
import { getAuthenticatedUserSession } from "@/lib/supabase/auth-session";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await getAuthenticatedUserSession();

    if (!auth.ok) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { supabase, user } = auth;

    const { id } = await params;

    // Check if user is admin
    const { data: userData } = await supabase
      .from("users")
      .select("role")
      .eq("id", user.id)
      .single();

    const isAdmin = userData?.role === "admin";

    // Use admin client for admin users to bypass expensive RLS checks
    const client = isAdmin ? createAdminClient() : supabase;

    // Fetch order items with product details
    const { data: items, error: itemsError } = await client
      .from("order_items")
      .select(
        `
        id, 
        quantity, 
        price, 
        product_id, 
        products!inner(id, name)
        `
      )
      .eq("order_id", id);

    if (itemsError) {
      throw itemsError;
    }

    const formattedItems = items?.map((item: any) => ({
      id: item.id,
      quantity: item.quantity,
      price: parseFloat(item.price),
      product_id: item.product_id,
      product_name: item.products?.name || "Unknown Product",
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
