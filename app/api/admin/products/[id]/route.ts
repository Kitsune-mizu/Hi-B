import { createAdminClient } from "@/lib/supabase/server";
import { getAuthenticatedAdminSession } from "@/lib/supabase/admin-auth";
import { NextResponse, NextRequest } from "next/server";
import { revalidatePath } from "next/cache";

/**
 * GET /api/admin/products/[id] - Get a single product
 * PATCH /api/admin/products/[id] - Update a product
 * DELETE /api/admin/products/[id] - Delete a product
 */

async function requireAdmin() {
  const auth = await getAuthenticatedAdminSession();

  if (!auth.ok) {
    const isUnauthenticated = auth.reason === "unauthenticated";
    return {
      ok: false as const,
      response: NextResponse.json(
        {
          error: isUnauthenticated
            ? "Not authenticated"
            : "Unauthorized - admin only",
        },
        { status: isUnauthenticated ? 401 : 403 },
      ),
    };
  }

  return {
    ok: true as const,
    supabase: auth.supabase,
  };
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;

    const auth = await requireAdmin();

    if (!auth.ok) {
      return auth.response;
    }

    const { supabase } = auth;

    // Get product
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
    console.error("[v0] Error fetching product:", error);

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
    const { id } = await params;

    const body = await request.json();

    const auth = await requireAdmin();

    if (!auth.ok) {
      return auth.response;
    }

    // Admin client
    const adminSupabase = createAdminClient();

    // Sanitize slug if provided
    const sanitizedSlug = body.slug
      ? body.slug
          .toLowerCase()
          .replace(/[^a-z0-9\s-]/g, "")
          .replace(/\s+/g, "-")
          .replace(/-+/g, "-")
          .replace(/^-+|-+$/g, "")
      : body.slug;

    // Build update payload conditionally
    const updatePayload: any = {
      ...body,
      slug: sanitizedSlug,
      updated_at: new Date().toISOString(),
    };

    // Only include discount_price if it's explicitly provided
    if (
      body.discount_price === undefined ||
      body.discount_price === null ||
      body.discount_price === ""
    ) {
      delete updatePayload.discount_price;
    }

    // Only include image_urls if it's provided and has values
    if (
      !body.image_urls ||
      (Array.isArray(body.image_urls) && body.image_urls.length === 0)
    ) {
      delete updatePayload.image_urls;
    }

    // UPDATE PRODUCT
    const { data: updatedProduct, error } = await adminSupabase
      .from("products")
      .update(updatePayload)
      .eq("id", id)
      .select()
      .single();

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 400 },
      );
    }

    // CLEAR NEXT CACHE
    revalidatePath("/products");
    revalidatePath(`/products/${updatedProduct.slug}`);
    revalidatePath("/admin/products");

    return NextResponse.json({
      success: true,
      message: "Product updated",
      product: updatedProduct,
    });
  } catch (error) {
    console.error("[v0] Error updating product:", error);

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
    const { id } = await params;

    const auth = await requireAdmin();

    if (!auth.ok) {
      return auth.response;
    }

    // Admin client
    const adminSupabase = createAdminClient();

    // DELETE PRODUCT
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

    // CLEAR CACHE
    revalidatePath("/products");
    revalidatePath("/admin/products");

    return NextResponse.json({
      success: true,
      message: "Product deleted",
    });
  } catch (error) {
    console.error("[v0] Error deleting product:", error);

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
