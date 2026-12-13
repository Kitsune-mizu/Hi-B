import { createAdminClient } from "@/lib/supabase/server";
import { requireAdminApiSession } from "@/lib/supabase/admin-auth";
import { NextResponse, NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { buildProductUpdatePayload } from "@/lib/helpers/product-payload";
import { recordInventoryMovementSafely } from "@/lib/helpers/inventory-ledger";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await requireAdminApiSession("products");

    if (!auth.ok) {
      return auth.response;
    }

    const { id } = await params;
    const { supabase } = auth;

    const { data: product, error } = await supabase
      .from("products")
      .select("*")
      .eq("id", id)
      .single();

    if (error || !product) {
      return NextResponse.json(
        { error: "Product not found" },
        { status: 404 },
      );
    }

    return NextResponse.json(product);
  } catch (error) {
    console.error("[ADMIN] Error fetching product:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await requireAdminApiSession("products");

    if (!auth.ok) {
      return auth.response;
    }

    const { id } = await params;
    const body = await request.json();

    const payloadResult = buildProductUpdatePayload(body, "sanitize");
    if (!payloadResult.ok) {
      return NextResponse.json(
        { error: payloadResult.error },
        { status: 400 },
      );
    }

    const adminSupabase = createAdminClient();

    const { data: existingProduct } = await adminSupabase
      .from("products")
      .select("stock")
      .eq("id", id)
      .maybeSingle();

    const { data: updatedProduct, error } = await adminSupabase
      .from("products")
      .update(payloadResult.payload)
      .eq("id", id)
      .select()
      .single();

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 400 },
      );
    }

    if (
      existingProduct &&
      updatedProduct &&
      existingProduct.stock !== updatedProduct.stock
    ) {
      await recordInventoryMovementSafely(adminSupabase, {
        productId: updatedProduct.id,
        stockBefore: existingProduct.stock,
        stockAfter: updatedProduct.stock,
        movementType: "manual_adjustment",
        reason:
          typeof body?.stock_reason === "string" && body.stock_reason.trim()
            ? body.stock_reason.trim()
            : "Product edit stock update",
        actorId: auth.user.id,
      });
    }

    revalidatePath("/products");
    revalidatePath(`/products/${updatedProduct.slug}`);
    revalidatePath("/admin/products");

    return NextResponse.json({
      success: true,
      message: "Product updated",
      product: updatedProduct,
    });
  } catch (error) {
    console.error("[ADMIN] Error updating product:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await requireAdminApiSession("products");

    if (!auth.ok) {
      return auth.response;
    }

    const { id } = await params;
    const adminSupabase = createAdminClient();

    const { error } = await adminSupabase
      .from("products")
      .delete()
      .eq("id", id);

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 400 },
      );
    }

    revalidatePath("/products");
    revalidatePath("/admin/products");

    return NextResponse.json({
      success: true,
      message: "Product deleted",
    });
  } catch (error) {
    console.error("[ADMIN] Error deleting product:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
