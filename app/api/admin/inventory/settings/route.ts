import { NextRequest, NextResponse } from "next/server";
import { requireAdminApiSession } from "@/lib/supabase/admin-auth";
import { createAdminClient } from "@/lib/supabase/server";
import {
  DEFAULT_INVENTORY_THRESHOLDS,
  getGlobalInventoryThresholds,
  inventoryAlertSettingsSchema,
  isMissingRelationError,
} from "@/lib/helpers/inventory-ledger";

export async function GET() {
  try {
    const auth = await requireAdminApiSession("products");
    if (!auth.ok) {
      return auth.response;
    }

    const adminSupabase = createAdminClient();
    const thresholds = await getGlobalInventoryThresholds(adminSupabase);

    return NextResponse.json({
      thresholds,
    });
  } catch (error) {
    console.error("[ADMIN INVENTORY SETTINGS] GET error:", error);
    return NextResponse.json(
      { error: "Failed to load inventory alert settings" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireAdminApiSession("products");
    if (!auth.ok) {
      return auth.response;
    }

    const rawBody: unknown = await request.json().catch(() => null);
    const parsed = inventoryAlertSettingsSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid threshold settings" },
        { status: 400 },
      );
    }

    const adminSupabase = createAdminClient();
    const { lowStockThreshold, criticalStockThreshold, notifyOutOfStock } = parsed.data;

    const { data: existing, error: findError } = await adminSupabase
      .from("inventory_alert_settings")
      .select("id")
      .is("product_id", null)
      .maybeSingle();

    if (findError && isMissingRelationError(findError)) {
      return NextResponse.json(
        {
          error: "Inventory alert settings table requires latest database migration",
          thresholds: DEFAULT_INVENTORY_THRESHOLDS,
        },
        { status: 503 },
      );
    }

    if (existing?.id) {
      const { error: updateError } = await adminSupabase
        .from("inventory_alert_settings")
        .update({
          low_stock_threshold: lowStockThreshold,
          critical_stock_threshold: criticalStockThreshold,
          notify_out_of_stock: notifyOutOfStock,
          updated_by: auth.user.id,
          updated_at: new Date().toISOString(),
        })
        .eq("id", existing.id);

      if (updateError) throw updateError;
    } else {
      const { error: insertError } = await adminSupabase
        .from("inventory_alert_settings")
        .insert({
          product_id: null,
          low_stock_threshold: lowStockThreshold,
          critical_stock_threshold: criticalStockThreshold,
          notify_out_of_stock: notifyOutOfStock,
          updated_by: auth.user.id,
        });

      if (insertError) throw insertError;
    }

    return NextResponse.json({
      success: true,
      thresholds: {
        lowStockThreshold,
        criticalStockThreshold,
        notifyOutOfStock,
      },
    });
  } catch (error) {
    console.error("[ADMIN INVENTORY SETTINGS] PATCH error:", error);
    return NextResponse.json(
      { error: "Failed to update inventory alert settings" },
      { status: 500 },
    );
  }
}
