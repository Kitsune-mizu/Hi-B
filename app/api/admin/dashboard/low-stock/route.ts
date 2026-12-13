import { NextResponse } from "next/server";
import { requireAdminApiSession } from "@/lib/supabase/admin-auth";
import { createAdminClient } from "@/lib/supabase/server";
import {
  classifyStockSeverity,
  getGlobalInventoryThresholds,
} from "@/lib/helpers/inventory-ledger";

export async function GET() {
  try {
    const auth = await requireAdminApiSession("dashboard");

    if (!auth.ok) {
      return auth.response;
    }

    const { supabase } = auth;
    const adminSupabase = createAdminClient();
    const thresholds = await getGlobalInventoryThresholds(adminSupabase);

    // Include stock === 0 (out-of-stock) explicitly alongside low/critical stock
    const { data: products, error } = await supabase
      .from("products")
      .select("id, name, stock")
      .lt("stock", thresholds.lowStockThreshold)
      .gte("stock", 0)
      .order("stock", { ascending: true })
      .order("name", { ascending: true })
      .limit(15);

    if (error) throw error;

    const enriched = (products || []).map((product) => ({
      id: product.id,
      name: product.name,
      stock: product.stock,
      severity: classifyStockSeverity(product.stock, thresholds),
    }));

    return NextResponse.json({
      products: enriched,
      thresholds,
    });
  } catch (error) {
    console.error("Low stock error:", error);
    return NextResponse.json(
      { error: "Failed to fetch low stock products" },
      { status: 500 },
    );
  }
}
