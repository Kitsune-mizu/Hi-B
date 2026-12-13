import { createAdminClient } from "@/lib/supabase/server";
import { requireAdminApiSession } from "@/lib/supabase/admin-auth";
import { NextResponse, NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { buildProductInsertPayload } from "@/lib/helpers/product-payload";
import { recordInventoryMovementSafely } from "@/lib/helpers/inventory-ledger";

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdminApiSession("products");

    if (!auth.ok) {
      return auth.response;
    }

    const body = await request.json();
    const payloadResult = buildProductInsertPayload(body, "sanitize");

    if (!payloadResult.ok) {
      return NextResponse.json(
        { error: payloadResult.error },
        { status: 400 },
      );
    }

    const adminSupabase = createAdminClient();

    const { data, error } = await adminSupabase
      .from("products")
      .insert(payloadResult.payload)
      .select()
      .single();

    if (error) {
      console.error("[ADMIN] Error creating product:", error);
      return NextResponse.json(
        { error: error.message },
        { status: 400 },
      );
    }

    if (data && data.stock > 0) {
      await recordInventoryMovementSafely(adminSupabase, {
        productId: data.id,
        stockBefore: 0,
        stockAfter: data.stock,
        movementType: "initial_stock",
        reason: "Initial catalog product creation",
        actorId: auth.user.id,
      });
    }

    revalidatePath("/products");
    revalidatePath(`/products/${data.slug}`);
    revalidatePath("/admin/products");

    return NextResponse.json({
      success: true,
      message: "Product created",
      product: data,
    });
  } catch (error) {
    console.error("[ADMIN] Error creating product:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
