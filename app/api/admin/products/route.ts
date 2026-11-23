import { createAdminClient } from "@/lib/supabase/server";
import { getAuthenticatedAdminSession } from "@/lib/supabase/admin-auth";
import { NextResponse, NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { buildProductInsertPayload } from "@/lib/helpers/product-payload";

/**
 * POST /api/admin/products - Create a new product
 */

export async function POST(request: NextRequest) {
  try {
    const auth = await getAuthenticatedAdminSession();

    if (!auth.ok) {
      const isUnauthenticated = auth.reason === "unauthenticated";
      return NextResponse.json(
        {
          error: isUnauthenticated
            ? "Not authenticated"
            : "Unauthorized - admin only",
        },
        { status: isUnauthenticated ? 401 : 403 },
      );
    }

    const body = await request.json();

    const payloadResult = buildProductInsertPayload(
      body,
      "sanitize",
    );

    if (!payloadResult.ok) {
      return NextResponse.json(
        { error: payloadResult.error },
        { status: 400 },
      );
    }

    const { payload } = payloadResult;

    // Admin client for bypassing RLS
    const adminSupabase = createAdminClient();

    const { data, error } = await adminSupabase
      .from("products")
      .insert(payload)
      .select()
      .single();

    if (error) {
      console.error("[ADMIN] Error creating product:", error);
      return NextResponse.json(
        { error: error.message },
        { status: 400 },
      );
    }

    // CLEAR CACHE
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
