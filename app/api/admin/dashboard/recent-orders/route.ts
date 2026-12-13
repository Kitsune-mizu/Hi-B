"use server";

import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { requireAdminApiSession } from "@/lib/supabase/admin-auth";

export async function GET() {
  try {
    const auth = await requireAdminApiSession("dashboard");

    if (!auth.ok) {
      return auth.response;
    }

    const admin = createAdminClient();
    if (!admin) {
      return NextResponse.json({ error: "Admin data service unavailable" }, { status: 503 });
    }

    // Expose only the minimal dashboard projection; operators do not receive
    // general read access to customer profiles just to render recent orders.
    const { data: orders, error } = await admin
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
