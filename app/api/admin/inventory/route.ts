import { NextRequest, NextResponse } from "next/server";
import { requireAdminApiSession } from "@/lib/supabase/admin-auth";
import { createAdminClient } from "@/lib/supabase/server";
import {
  getGlobalInventoryThresholds,
  inventoryMovementTypes,
  isMissingRelationError,
} from "@/lib/helpers/inventory-ledger";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAdminApiSession("products");
    if (!auth.ok) {
      return auth.response;
    }

    const adminSupabase = createAdminClient();
    const { searchParams } = new URL(request.url);
    const productId = searchParams.get("productId")?.trim() || null;
    const rawType = searchParams.get("type")?.trim() || null;
    const movementType =
      rawType && (inventoryMovementTypes as readonly string[]).includes(rawType)
        ? rawType
        : null;

    const parsedLimit = parseInt(searchParams.get("limit") || "30", 10);
    const limit = Number.isFinite(parsedLimit)
      ? Math.min(Math.max(parsedLimit, 1), 100)
      : 30;

    const thresholds = await getGlobalInventoryThresholds(adminSupabase);

    let query = adminSupabase
      .from("inventory_movements")
      .select(
        `
        id,
        product_id,
        quantity_delta,
        stock_before,
        stock_after,
        movement_type,
        reason,
        reference_id,
        actor_id,
        created_at,
        products(id, name, slug),
        users:actor_id(id, name, email)
      `,
      )
      .order("created_at", { ascending: false })
      .limit(limit);

    if (productId) {
      query = query.eq("product_id", productId);
    }
    if (movementType) {
      query = query.eq("movement_type", movementType);
    }

    const { data, error } = await query;

    if (error) {
      if (isMissingRelationError(error)) {
        return NextResponse.json({
          movements: [],
          thresholds,
          ledgerAvailable: false,
        });
      }
      throw error;
    }

    return NextResponse.json({
      movements: data || [],
      thresholds,
      ledgerAvailable: true,
    });
  } catch (error) {
    console.error("[ADMIN INVENTORY] Error fetching ledger:", error);
    return NextResponse.json(
      { error: "Failed to fetch inventory movements" },
      { status: 500 },
    );
  }
}
