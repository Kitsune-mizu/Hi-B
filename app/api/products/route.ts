import { createClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";
import { createSafeApiErrorPayload } from "@/lib/server-action-response";
import { retryIdempotentOperation } from "@/lib/errors/error-classifier";
import {
  CATALOG_PAGE_SIZE,
  filterSortAndPaginateCatalog,
  normalizeCatalogSearch,
  parseCatalogPage,
  parseCatalogPriceFilter,
  resolveCatalogSort,
} from "@/lib/helpers/catalog-query";
import { isMissingRelationError } from "@/lib/helpers/inventory-ledger";

function mapLegacySortToCatalogSort(
  sortParam: string | null,
  sortField: string | null,
  sortOrder: string | null,
  hasSearch: boolean,
): string {
  if (sortParam) {
    return resolveCatalogSort(sortParam, hasSearch);
  }
  if (sortField === "price" || sortField === "discount_price") {
    return sortOrder === "asc" ? "price-asc" : "price-desc";
  }
  if (sortField === "name") {
    return sortOrder === "asc" ? "name-asc" : "name-desc";
  }
  return hasSearch ? "relevance" : "newest";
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
    const minPrice = parseCatalogPriceFilter(searchParams.get("minPrice"));
    const maxPrice = parseCatalogPriceFilter(searchParams.get("maxPrice"));
    const page = parseCatalogPage(searchParams.get("page"));
    const rawLimit = Number.parseInt(searchParams.get("limit") || String(CATALOG_PAGE_SIZE), 10);
    const limit = Number.isFinite(rawLimit)
      ? Math.min(Math.max(rawLimit, 1), 100)
      : CATALOG_PAGE_SIZE;

    const safeSearch = normalizeCatalogSearch(search);
    const sort = mapLegacySortToCatalogSort(
      searchParams.get("sort"),
      searchParams.get("sortField"),
      searchParams.get("sortOrder"),
      safeSearch.length > 0,
    );

    const hasExplicitPagination =
      searchParams.has("page") || searchParams.has("limit") || searchParams.get("paginated") === "1";

    const result = await retryIdempotentOperation(
      async () => {
        const offset = (page - 1) * limit;
        const { data: rpcData, error: rpcError } = await supabase.rpc(
          "search_catalog_products",
          {
            p_search: safeSearch || null,
            p_category: category || null,
            p_brand: brand || null,
            p_min_price: minPrice,
            p_max_price: maxPrice,
            p_discount:
              discount === "on-sale" || discount === "regular-price" ? discount : null,
            p_stock:
              stock === "in-stock" || stock === "low-stock" || stock === "out-of-stock"
                ? stock
                : null,
            p_sort: sort,
            p_limit: limit,
            p_offset: offset,
          },
        );

        if (!rpcError && Array.isArray(rpcData)) {
          const totalCount =
            rpcData.length > 0 ? Number(rpcData[0].total_count || rpcData.length) : 0;
          return {
            items: rpcData,
            totalCount,
            page,
            pageSize: limit,
            totalPages: Math.max(1, Math.ceil(totalCount / limit)),
          };
        }

        if (rpcError && !isMissingRelationError(rpcError)) {
          throw rpcError;
        }

        const { data: rows, error } = await supabase
          .from("products")
          .select(`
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
          `)
          .eq("is_active", true);

        if (error) throw error;

        return filterSortAndPaginateCatalog(rows || [], {
          search: safeSearch,
          category,
          brand,
          minPrice,
          maxPrice,
          discount,
          stock,
          sort,
          page,
          pageSize: limit,
        });
      },
      {
        idempotent: true,
        maxAttempts: 2,
        baseDelayMs: 200,
      },
    );

    if (hasExplicitPagination) {
      return NextResponse.json(result);
    }

    return NextResponse.json(result.items);
  } catch (error) {
    const safe = createSafeApiErrorPayload(error, "api:products:GET");
    return NextResponse.json(safe.body, { status: safe.status });
  }
}
