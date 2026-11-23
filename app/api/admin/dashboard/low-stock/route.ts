"use server";

import { NextResponse } from "next/server";
import { requireAdminApiSession } from "@/lib/supabase/admin-auth";

export async function GET() {
  try {
    const auth = await requireAdminApiSession();

    if (!auth.ok) {
      return auth.response;
    }

    const { supabase } = auth;

    const { data: products, error } = await supabase
      .from("products")
      .select("id, name, stock")
      .lt("stock", 10)
      .gt("stock", 0)
      .order("stock", { ascending: true })
      .limit(10);

    if (error) throw error;

    return NextResponse.json(products || []);
  } catch (error) {
    console.error("Low stock error:", error);
    return NextResponse.json(
      { error: "Failed to fetch low stock products" },
      { status: 500 },
    );
  }
}
