import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAdminApiSession } from "@/lib/supabase/admin-auth";
import { createAdminClient } from "@/lib/supabase/server";
import {
  isMissingRelationError,
  manualStockAdjustmentSchema,
  recordInventoryMovementSafely,
} from "@/lib/helpers/inventory-ledger";

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdminApiSession("products");
    if (!auth.ok) {
      return auth.response;
    }

    const rawBody: unknown = await request.json().catch(() => null);
    const parsed = manualStockAdjustmentSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid stock adjustment payload" },
        { status: 400 },
      );
    }

    const { productId, newStock, movementType, reason } = parsed.data;
    const { supabase, user } = auth;

    // Prefer atomic transactional RPC when migration is applied
    const { data: rpcResult, error: rpcError } = await supabase.rpc(
      "admin_adjust_product_stock",
      {
        p_product_id: productId,
        p_new_stock: newStock,
        p_movement_type: movementType,
        p_reason: reason,
      },
    );

    if (!rpcError && rpcResult) {
      revalidatePath("/products");
      revalidatePath("/admin/products");
      revalidatePath(`/admin/products/${productId}`);
      revalidatePath("/admin/dashboard");

      return NextResponse.json({
        success: true,
        adjustment: rpcResult,
      });
    }

    // Only fall back when the RPC itself is not deployed yet
    if (rpcError && !isMissingRelationError(rpcError)) {
      const statusCode = rpcError.message.toLowerCase().includes("not found")
        ? 404
        : 400;
      return NextResponse.json(
        { error: rpcError.message },
        { status: statusCode },
      );
    }

    const adminSupabase = createAdminClient();
    const { data: existingProduct, error: fetchError } = await adminSupabase
      .from("products")
      .select("id, slug, stock")
      .eq("id", productId)
      .single();

    if (fetchError || !existingProduct) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    if (existingProduct.stock === newStock) {
      return NextResponse.json(
        { error: "New stock matches current stock" },
        { status: 400 },
      );
    }

    const { error: updateError } = await adminSupabase
      .from("products")
      .update({ stock: newStock, updated_at: new Date().toISOString() })
      .eq("id", productId);

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 400 });
    }

    await recordInventoryMovementSafely(adminSupabase, {
      productId,
      stockBefore: existingProduct.stock,
      stockAfter: newStock,
      movementType,
      reason,
      actorId: user.id,
    });

    revalidatePath("/products");
    revalidatePath(`/products/${existingProduct.slug}`);
    revalidatePath("/admin/products");
    revalidatePath(`/admin/products/${productId}`);
    revalidatePath("/admin/dashboard");

    return NextResponse.json({
      success: true,
      adjustment: {
        product_id: productId,
        stock_before: existingProduct.stock,
        stock_after: newStock,
        quantity_delta: newStock - existingProduct.stock,
      },
    });
  } catch (error) {
    console.error("[ADMIN INVENTORY ADJUST] Unexpected error:", error);
    return NextResponse.json(
      { error: "Failed to adjust product stock" },
      { status: 500 },
    );
  }
}
