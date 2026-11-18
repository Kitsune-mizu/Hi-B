import { createClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const supabase = await createClient();

  try {
    // =========================
    // AUTH & ADMIN CHECK
    // =========================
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

    const { id } = await params;
    if (!id) {
      return NextResponse.json(
        { error: "Product ID is required" },
        { status: 400 }
      );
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

    // =========================
    // SANITIZE & LOGIKA GAMBAR
    // =========================
    const validImageUrls = Array.isArray(body.image_urls)
      ? body.image_urls.filter((url: unknown) => typeof url === "string" && url.trim() !== "").map((url: string) => url.trim())
      : [];

    // =========================
    // UPDATE PAYLOAD
    // =========================
    const updatePayload: any = {
      name: body.name?.trim(),
      slug: body.slug?.trim(),
      description: body.description?.trim(),
      category: body.category?.trim(),
      brand: body.brand?.trim(),
      price: price,
      discount_price: discountPrice,
      stock: body.stock !== undefined ? Number(body.stock) : undefined,
      tax_rate: body.tax_rate !== undefined ? Number(body.tax_rate) : undefined,
      tags: Array.isArray(body.tags) ? body.tags.filter((t: any) => typeof t === "string") : undefined,
      payment_methods: Array.isArray(body.payment_methods) ? body.payment_methods : undefined,
      updated_at: new Date().toISOString(),
    };

    // Hanya update gambar jika ada validImageUrls
    if (validImageUrls.length > 0) {
      updatePayload.image_url = validImageUrls[0];
      updatePayload.image_urls = validImageUrls;
    }

    // =========================
    // UPDATE PRODUCT
    // =========================
    const { data, error } = await supabase
      .from("products")
      .update(updatePayload)
      .eq("id", id)
      .select("*")
      .single();

    if (error) throw error;

    return NextResponse.json(data);
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Failed to update product" },
      { status: 400 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const supabase = await createClient();

  try {
    // AUTH & ROLE CHECK (Standard)
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { data: userProfile, error: roleError } = await supabase
      .from("users").select("role").eq("id", user.id).single();
    if (roleError || userProfile?.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const { id } = await params;

    const { error } = await supabase.from("products").delete().eq("id", id);
    if (error) throw error;

    return NextResponse.json({ success: true, message: "Product deleted successfully" });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || "Failed to delete" }, { status: 400 });
  }
}