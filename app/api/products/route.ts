import { createClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";
import { createSafeApiErrorPayload } from "@/lib/server-action-response";
import { retryIdempotentOperation } from "@/lib/errors/error-classifier";
import { normalizeCatalogSearch } from "@/lib/helpers/catalog-query";

const ALLOWED_SORT_FIELDS = new Set([
  "created_at",
  "updated_at",
  "name",
  "price",
  "discount_price",
  "stock",
]);

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;

  try {
    const supabase = await createClient();

    const category = searchParams.get("category");
    const brand = searchParams.get("brand");
    const search = searchParams.get("search");
    const stock = searchParams.get("stock");
    const discount = searchParams.get("discount");
    const rawSortField = searchParams.get("sortField") || "created_at";
    const sortField = ALLOWED_SORT_FIELDS.has(rawSortField)
      ? rawSortField
      : "created_at";
    const sortOrder = searchParams.get("sortOrder") || "desc";

    const products = await retryIdempotentOperation(
      async () => {
        let query = supabase.from("products").select(`
          id,
          name,
          slug,
          brand,
          category,
          price,
          discount_price,
          stock,
          image_url,
          image_urls,
          description,
          tags,
          tax_rate,
          payment_methods,
          created_at,
          updated_at
        `);

        if (category) query = query.eq("category", category);
        if (brand) query = query.eq("brand", brand);
        const safeSearch = normalizeCatalogSearch(search);
        if (safeSearch) {
          query = query.or(
            `name.ilike.%${safeSearch}%,description.ilike.%${safeSearch}%`,
          );
        }

        if (stock === "in-stock") query = query.gt("stock", 0);
        if (stock === "low-stock") query = query.gt("stock", 0).lte("stock", 5);
        if (stock === "out-of-stock") query = query.eq("stock", 0);

        if (discount === "on-sale") query = query.gt("discount_price", 0);
        if (discount === "regular-price")
          query = query.or("discount_price.is.null,discount_price.eq.0");

        const { data, error } = await query.order(sortField, {
          ascending: sortOrder === "asc",
        });

        if (error) throw error;
        return data || [];
      },
      {
        idempotent: true,
        maxAttempts: 2,
        baseDelayMs: 200,
      },
    );

    return NextResponse.json(products);
  } catch (error) {
    const safe = createSafeApiErrorPayload(error, "api:products:GET");
    return NextResponse.json(safe.body, { status: safe.status });
  }
}