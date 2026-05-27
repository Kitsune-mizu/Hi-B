import { createClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  const supabase = await createClient();

  try {
    // AUTH & ROLE CHECK (Sama seperti sebelumnya)
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { data: userProfile, error: roleError } = await supabase
      .from("users")
      .select("role")
      .eq("id", user.id)
      .single();

    if (roleError || userProfile?.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();

    // =========================
    // VALIDASI PRICE (Diperbaiki)
    // =========================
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

    // Build payload conditionally based on what fields exist
    const payload: any = {
      name: body.name?.trim() || null,
      slug: body.slug?.trim() || null,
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

    const { data, error } = await supabase.from("products").insert(payload).select().single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    return NextResponse.json(data);
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || "Failed to create product" }, { status: 400 });
  }
}

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const searchParams = request.nextUrl.searchParams;

  try {
    const category = searchParams.get("category");
    const brand = searchParams.get("brand");
    const search = searchParams.get("search");
    
    // Params baru
    const stock = searchParams.get("stock");
    const discount = searchParams.get("discount");
    const sortField = searchParams.get("sortField") || "created_at";
    const sortOrder = searchParams.get("sortOrder") || "desc";

    let query = supabase.from("products").select("*");

    // FILTERS
    if (category) query = query.eq("category", category);
    if (brand) query = query.eq("brand", brand);
    if (search) query = query.or(`name.ilike.%${search}%,description.ilike.%${search}%`);

    // STOCK FILTER
    if (stock === "in-stock") query = query.gt("stock", 0);
    if (stock === "low-stock") query = query.gt("stock", 0).lte("stock", 5);
    if (stock === "out-of-stock") query = query.eq("stock", 0);

    // DISCOUNT FILTER
    if (discount === "on-sale") query = query.gt("discount_price", 0);
    if (discount === "regular-price") query = query.or("discount_price.is.null,discount_price.eq.0");

    // SORTING & EXECUTION
    const { data, error } = await query.order(sortField, { ascending: sortOrder === "asc" });

    if (error) throw error;

    return NextResponse.json(data || []);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
}