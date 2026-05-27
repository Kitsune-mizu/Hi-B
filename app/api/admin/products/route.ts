import { createClient, createAdminClient } from "@/lib/supabase/server";
import { NextResponse, NextRequest } from "next/server";
import { revalidatePath } from "next/cache";

/**
 * POST /api/admin/products - Create a new product
 */

async function verifyAdmin(userId: string) {
  const supabase = await createClient();

  const { data: user_profile } = await supabase
    .from("users")
    .select("role")
    .eq("id", userId)
    .single();

  return user_profile?.role === "admin";
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Not authenticated" },
        { status: 401 }
      );
    }

    // Verify admin
    const isAdmin = await verifyAdmin(user.id);

    if (!isAdmin) {
      return NextResponse.json(
        { error: "Unauthorized - admin only" },
        { status: 403 }
      );
    }

    const body = await request.json();

    // VALIDASI PRICE
    const price = body.price !== undefined && body.price !== null && body.price !== ""
        ? Number(body.price)
        : null;
        
    const discountPrice = body.discount_price !== undefined && body.discount_price !== null && body.discount_price !== ""
        ? Number(body.discount_price)
        : null;

    if (price !== null && discountPrice !== null && discountPrice >= price) {
      return NextResponse.json(
        { error: "Discount price must be lower than regular price" },
        { status: 400 }
      );
    }

    // IMAGE NORMALIZATION & PAYLOAD
    const imageUrls = Array.isArray(body.image_urls)
      ? body.image_urls.filter((url: unknown) => typeof url === "string" && url.trim() !== "").map((url: string) => url.trim())
      : [];
    const mainImage = imageUrls[0] || body.image_url?.trim() || "/placeholder.png";

    // Sanitize slug - only allow lowercase letters, numbers, and hyphens
    const sanitizedSlug = body.slug
      ? body.slug
          .toLowerCase()
          .replace(/[^a-z0-9\s-]/g, '') // Remove special characters
          .replace(/\s+/g, '-')           // Replace spaces with hyphens
          .replace(/-+/g, '-')           // Replace multiple hyphens with single
          .replace(/^-+|-+$/g, '')       // Remove leading/trailing hyphens
      : null;

    // Build payload conditionally based on what fields exist
    const payload: any = {
      name: body.name?.trim() || null,
      slug: sanitizedSlug,
      description: body.description?.trim() || null,
      category: body.category?.trim() || null,
      brand: body.brand?.trim() || null,
      price: price || 0,
      stock: Number(body.stock || 0),
      image_url: mainImage,
      tags: Array.isArray(body.tags) ? body.tags.filter((t: any) => typeof t === "string") : [],
      tax_rate: Number(body.tax_rate || 0),
      payment_methods: Array.isArray(body.payment_methods) ? body.payment_methods : [],
    };

    // Only include discount_price if it has a value
    if (discountPrice !== null) {
      payload.discount_price = discountPrice;
    }

    // Only include image_urls if we have multiple images
    if (imageUrls.length > 1) {
      payload.image_urls = imageUrls;
    }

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
        { status: 400 }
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
      { status: 500 }
    );
  }
}
