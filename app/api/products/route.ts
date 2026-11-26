import { createClient } from "@/lib/supabase/server";
import { requireAdminApiSession } from "@/lib/supabase/admin-auth";
import { NextRequest, NextResponse } from "next/server";
import { buildProductInsertPayload } from "@/lib/helpers/product-payload";
import { createSafeApiErrorPayload } from "@/lib/server-action-response";
import { retryIdempotentOperation } from "@/lib/errors/error-classifier";

const ALLOWED_SORT_FIELDS = new Set([
  "created_at",
  "updated_at",
  "name",
  "price",
  "discount_price",
  "stock",
]);

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdminApiSession();
    if (!auth.ok) return auth.response;

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        {
          error: "Format data permintaan tidak valid.",
          code: "VALIDATION_ERROR",
          category: "APPLICATION_ERROR",
          retryable: false,
          requiresLogin: false,
        },
        { status: 400 },
      );
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        {
          error: "Format data produk tidak valid.",
          code: "VALIDATION_ERROR",
          category: "APPLICATION_ERROR",
          retryable: false,
          requiresLogin: false,
        },
        { status: 400 },
      );
    }

    const payloadResult = buildProductInsertPayload(
      body as Parameters<typeof buildProductInsertPayload>[0],
      "trim",
    );

    if (!payloadResult.ok) {
      return NextResponse.json(
        {
          error: payloadResult.error,
          code: "VALIDATION_ERROR",
          category: "APPLICATION_ERROR",
          retryable: false,
          requiresLogin: false,
        },
        { status: 400 },
      );
    }

    const { data, error } = await auth.supabase
      .from("products")
      .insert(payloadResult.payload)
      .select()
      .single();

    if (error) {
      const safe = createSafeApiErrorPayload(error, "api:products:POST");
      return NextResponse.json(safe.body, { status: safe.status });
    }

    return NextResponse.json(data);
  } catch (error) {
    const safe = createSafeApiErrorPayload(error, "api:products:POST_exception");
    return NextResponse.json(safe.body, { status: safe.status });
  }
}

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
        let query = supabase.from("products").select("*");

        if (category) query = query.eq("category", category);
        if (brand) query = query.eq("brand", brand);
        if (search) {
          const safeSearch = search.replace(/[,%()]/g, " ").trim();
          if (safeSearch) {
            query = query.or(
              `name.ilike.%${safeSearch}%,description.ilike.%${safeSearch}%`,
            );
          }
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