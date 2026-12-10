import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getTrustedUserRole } from "@/lib/supabase/user-role";
import { redirect } from "next/navigation";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { ProductsGrid } from "@/components/products/products-grid";
import { ProductFilters, MobileProductFilterWrapper } from "@/components/products/product-filters";
import { ProductSearch } from "@/components/products/product-search";
import { CatalogPagination } from "@/components/products/catalog-pagination";
import {
  CATALOG_PAGE_SIZE,
  filterSortAndPaginateCatalog,
  normalizeCatalogSearch,
  parseCatalogPage,
  parseCatalogPriceFilter,
  resolveCatalogSort,
} from "@/lib/helpers/catalog-query";
import { isMissingRelationError } from "@/lib/helpers/inventory-ledger";
import { CyberGridBackdrop, CyberHudLines, HankoStamp } from "@/components/ui/neo-tokyo-accents";
import type { Product } from "@/lib/types";
import type { PaymentMethod } from "@/lib/constants";

interface ProductsPageProps {
  searchParams: Promise<{
    category?: string;
    brand?: string;
    search?: string;
    sort?: string;
    minPrice?: string;
    maxPrice?: string;
    discount?: string;
    page?: string;
  }>;
}

function mapRowToProduct(row: {
  id: string;
  name: string;
  slug: string;
  brand: string | null;
  category: string | null;
  price: number;
  discount_price: number | null;
  stock: number;
  image_url: string | null;
  image_urls: string[] | null;
  description: string | null;
  tags: string[] | null;
  tax_rate: number | null;
  payment_methods: string[] | null;
  created_at: string;
  updated_at?: string;
}): Product {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    brand: row.brand,
    category: row.category,
    price: Number(row.price),
    discount_price:
      row.discount_price !== null && row.discount_price !== undefined
        ? Number(row.discount_price)
        : null,
    stock: row.stock,
    image_url: row.image_url,
    image_urls: row.image_urls,
    description: row.description,
    tags: row.tags,
    tax_rate: row.tax_rate ?? 0,
    payment_methods: (row.payment_methods ?? []) as PaymentMethod[],
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export default async function ProductsPage({
  searchParams,
}: ProductsPageProps) {
  const params = await searchParams;
  const supabase = await createClient();

  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  if (authUser) {
    let trustedRole: string | null = null;

    try {
      trustedRole = await getTrustedUserRole(supabase, authUser.id);
    } catch (profileError) {
      console.error("[Products] Role lookup unavailable:", profileError);
    }

    if (trustedRole === "admin") {
      redirect("/admin/dashboard");
    }
  }

  const normalizedSearch = normalizeCatalogSearch(params.search);
  const minPrice = parseCatalogPriceFilter(params.minPrice);
  const maxPrice = parseCatalogPriceFilter(params.maxPrice);
  const currentPage = parseCatalogPage(params.page);
  const effectiveSort = resolveCatalogSort(params.sort, normalizedSearch.length > 0);
  const offset = (currentPage - 1) * CATALOG_PAGE_SIZE;

  const cartCountPromise = authUser
    ? supabase
        .from("cart")
        .select("id", { count: "exact", head: true })
        .eq("user_id", authUser.id)
    : Promise.resolve({ count: 0 });

  const facetsPromise = supabase
    .from("products")
    .select("category, brand")
    .eq("is_active", true);

  const rpcPromise = supabase.rpc("search_catalog_products", {
    p_search: normalizedSearch || null,
    p_category: params.category || null,
    p_brand: params.brand || null,
    p_min_price: minPrice,
    p_max_price: maxPrice,
    p_discount:
      params.discount === "on-sale" || params.discount === "regular-price"
        ? params.discount
        : null,
    p_stock: null,
    p_sort: effectiveSort,
    p_limit: CATALOG_PAGE_SIZE,
    p_offset: offset,
  });

  const [cartResult, facetsResult, rpcResult] = await Promise.all([
    cartCountPromise,
    facetsPromise,
    rpcPromise,
  ]);

  const cartCount = cartResult.count || 0;

  let products: Product[] = [];
  let totalCount = 0;
  let totalPages = 1;
  let safePage = currentPage;

  if (!rpcResult.error && Array.isArray(rpcResult.data)) {
    const rows = rpcResult.data;
    totalCount = rows.length > 0 ? Number(rows[0].total_count || rows.length) : 0;
    totalPages = Math.max(1, Math.ceil(totalCount / CATALOG_PAGE_SIZE));
    safePage = Math.min(currentPage, totalPages);

    if (totalCount > 0 && rows.length === 0 && currentPage > totalPages) {
      const clampedOffset = (totalPages - 1) * CATALOG_PAGE_SIZE;
      const retryRpc = await supabase.rpc("search_catalog_products", {
        p_search: normalizedSearch || null,
        p_category: params.category || null,
        p_brand: params.brand || null,
        p_min_price: minPrice,
        p_max_price: maxPrice,
        p_discount:
          params.discount === "on-sale" || params.discount === "regular-price"
            ? params.discount
            : null,
        p_stock: null,
        p_sort: effectiveSort,
        p_limit: CATALOG_PAGE_SIZE,
        p_offset: clampedOffset,
      });
      products = (retryRpc.data || []).map(mapRowToProduct);
    } else {
      products = rows.map(mapRowToProduct);
    }
  } else {
    if (rpcResult.error && !isMissingRelationError(rpcResult.error)) {
      console.error("[Products] Search RPC warning, falling back:", rpcResult.error.message);
    }

    const { data: allActiveProducts } = await supabase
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

    const mappedAll = (allActiveProducts || []).map(mapRowToProduct);
    const paginated = filterSortAndPaginateCatalog(mappedAll, {
      search: normalizedSearch,
      category: params.category,
      brand: params.brand,
      minPrice,
      maxPrice,
      discount: params.discount,
      sort: effectiveSort,
      page: currentPage,
      pageSize: CATALOG_PAGE_SIZE,
    });

    products = paginated.items;
    totalCount = paginated.totalCount;
    totalPages = paginated.totalPages;
    safePage = paginated.page;
  }

  const facetRows = facetsResult.data || [];
  const categories = [
    ...new Set(facetRows.map((p) => p.category).filter((v): v is string => Boolean(v))),
  ].sort();
  const brands = [
    ...new Set(facetRows.map((p) => p.brand).filter((v): v is string => Boolean(v))),
  ].sort();

  return (
    <div className="flex min-h-screen flex-col">
      <Header cartCount={cartCount} />
      <main className="flex-1 relative overflow-hidden bg-slate-50/35">
        <CyberGridBackdrop />
        <CyberHudLines code="CATALOG // ARCHIVE-ALL" japaneseTag="商品一覧" />

        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 overflow-hidden z-0"
        >
          <span className="absolute -right-6 top-8 text-[210px] font-black text-slate-200/45 leading-none tracking-tighter">
            装備
          </span>
          <span className="absolute -left-10 bottom-16 text-[190px] font-black text-slate-200/35 leading-none tracking-tighter">
            蔵
          </span>
          <div className="hidden lg:block absolute right-10 top-4">
            <HankoStamp
              topChar="全品"
              bottomChar="目録"
              subLabel="CAT.DB"
              className="-rotate-6 bg-white/75"
            />
          </div>
        </div>

        <Suspense
          fallback={
            <div className="flex items-center justify-center p-12 relative z-10">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-neutral-200 border-t-neutral-900" />
            </div>
          }
        >
          <div className="container mx-auto px-4 py-8 relative z-10">
            <div className="mb-8 relative flex flex-col gap-5 lg:grid lg:grid-cols-[1fr_minmax(320px,440px)_1fr] lg:items-end lg:gap-6">
              <div className="text-left">
                <div className="flex items-center gap-2 mb-2">
                  <span className="h-0.5 w-6 bg-red-600 rounded-full" />
                  <span className="font-mono text-[10px] font-bold tracking-[0.25em] text-slate-400 uppercase">
                    NTK-GEAR // INDEX
                  </span>
                </div>
                <h1 className="font-heading text-3xl font-bold flex items-center uppercase">
                  <span className="text-red-600 mr-2 select-none normal-case">|</span>
                  {params.category ? params.category : "ALL PRODUCTS"}{" "}
                  <span className="text-red-600 mx-2 font-bold normal-case">/</span>{" "}
                  <span className="normal-case text-2xl font-bold text-slate-700">商品一覧</span>
                </h1>
                <p className="mt-2 text-muted-foreground pl-4 flex items-center gap-2 text-sm">
                  <span className="inline-block h-1.5 w-1.5 rounded-full bg-red-600/70" />
                  <span>
                    {totalCount} {totalCount === 1 ? "product" : "products"} found
                    {totalPages > 1 ? ` • Page ${safePage} of ${totalPages}` : ""}
                  </span>
                </p>
              </div>

              <div className="mx-auto w-full max-w-md lg:max-w-none">
                <MobileProductFilterWrapper
                  categories={categories}
                  brands={brands}
                  currentCategory={params.category}
                  currentBrand={params.brand}
                  currentSort={params.sort}
                  currentMinPrice={params.minPrice}
                  currentMaxPrice={params.maxPrice}
                  currentDiscount={params.discount}
                >
                  <ProductSearch key={params.search ?? ""} currentSearch={params.search} />
                </MobileProductFilterWrapper>
              </div>

              <div className="hidden lg:block" aria-hidden="true" />
            </div>

            <div className="flex flex-col lg:flex-row gap-8">
              <aside className="hidden lg:block w-full lg:w-64 shrink-0">
                <ProductFilters
                  categories={categories}
                  brands={brands}
                  currentCategory={params.category}
                  currentBrand={params.brand}
                  currentSort={params.sort}
                  currentMinPrice={params.minPrice}
                  currentMaxPrice={params.maxPrice}
                  currentDiscount={params.discount}
                />
              </aside>

              <div className="flex-1">
                <ProductsGrid products={products} />
                <CatalogPagination
                  currentPage={safePage}
                  totalPages={totalPages}
                  totalCount={totalCount}
                  pageSize={CATALOG_PAGE_SIZE}
                  searchParams={params}
                />
              </div>
            </div>
          </div>
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
