"use server";

import { NextResponse } from "next/server";
import { requireAdminApiSession } from "@/lib/supabase/admin-auth";

export async function GET() {
  try {
    const auth = await requireAdminApiSession("dashboard");

    if (!auth.ok) {
      return auth.response;
    }

    const { supabase } = auth;

    const { data: orders, error } = await supabase
      .from("orders")
      .select(
        `
        id,
        total_price,
        status,
        created_at,
        users!inner(name)
      `,
      )
      .order("created_at", { ascending: false })
      .limit(5);

    if (error) throw error;

    return NextResponse.json(
      orders?.map((order: any) => ({
        id: order.id,
        total_price: order.total_price,
        status: order.status,
        created_at: order.created_at,
        user_name: order.users?.name,
      })) || [],
    );
  } catch (error) {
    console.error("Recent orders error:", error);
    return NextResponse.json(
      { error: "Failed to fetch recent orders" },
      { status: 500 },
    );
  }
}
