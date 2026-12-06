import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getTrustedUserRole } from "@/lib/supabase/user-role";
import { redirect } from "next/navigation";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { ProductsGrid } from "@/components/products/products-grid";
import { ProductFilters, MobileProductFilterWrapper } from "@/components/products/product-filters";
import { ProductSearch } from "@/components/products/product-search";
import {
  buildEffectivePriceFilter,
  normalizeCatalogSearch,
  parseCatalogPriceFilter,
} from "@/lib/helpers/catalog-query";
import { CyberGridBackdrop, CyberHudLines, HankoStamp } from "@/components/ui/neo-tokyo-accents";

interface ProductsPageProps {
  searchParams: Promise<{
    category?: string;
    brand?: string;
    search?: string;
    sort?: string;
    minPrice?: string;
    maxPrice?: string;
    discount?: string;
  }>;
}

export default async function ProductsPage({
  searchParams,
}: ProductsPageProps) {
  const params = await searchParams;
  const supabase = await createClient();

  // Get current user for cart count
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  // Use the database profile, not user-editable Auth metadata, for role decisions.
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

  const cartCountPromise = authUser
    ? supabase
        .from("cart")
        .select("id", { count: "exact", head: true })
        .eq("user_id", authUser.id)
    : Promise.resolve({ count: 0 });

  // Build query - select only needed columns for better performance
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

  if (params.category) {
    query = query.eq("category", params.category);
  }

  if (params.brand) {
    query = query.eq("brand", params.brand);
  }

  const normalizedSearch = normalizeCatalogSearch(params.search);
  if (normalizedSearch) {
    query = query.or(
      `name.ilike.%${normalizedSearch}%,description.ilike.%${normalizedSearch}%`,
    );
  }

  const minPrice = parseCatalogPriceFilter(params.minPrice);
  if (minPrice !== null) {
    query = query.or(buildEffectivePriceFilter("gte", minPrice));
  }

  const maxPrice = parseCatalogPriceFilter(params.maxPrice);
  if (maxPrice !== null) {
    query = query.or(buildEffectivePriceFilter("lte", maxPrice));
  }

  if (params.discount === "on-sale") {
    query = query.gt("discount_price", 0);
  } else if (params.discount === "regular-price") {
    query = query.or("discount_price.is.null,discount_price.eq.0");
  }

  switch (params.sort) {
    case "price-asc":
      query = query.order("price", { ascending: true });
      break;
    case "price-desc":
      query = query.order("price", { ascending: false });
      break;
    case "name-asc":
      query = query.order("name", { ascending: true });
      break;
    case "name-desc":
      query = query.order("name", { ascending: false });
      break;
    default:
      query = query.order("created_at", { ascending: false });
  }

  const [cartResult, { data: products }] = await Promise.all([
    cartCountPromise,
    query,
  ]);
  const cartCount = cartResult.count || 0;

  const categories = [
    ...new Set(products?.map((p) => p.category).filter(Boolean)),
  ];
  const brands = [...new Set(products?.map((p) => p.brand).filter(Boolean))];

  return (
    <div className="flex min-h-screen flex-col">
      <Header cartCount={cartCount} />
      <main className="flex-1 relative overflow-hidden bg-slate-50/35">
        <CyberGridBackdrop />
        <CyberHudLines code="CATALOG // ARCHIVE-ALL" japaneseTag="商品一覧" />

        {/* Background Kanji Watermarks & Hanko Stamp */}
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

        <Suspense fallback={
          <div className="flex items-center justify-center p-12 relative z-10">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-neutral-200 border-t-neutral-900" />
          </div>
        }>
          <div className="container mx-auto px-4 py-8 relative z-10">
            {/* Page Header */}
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
                  <span>{products?.length || 0} products found</span>
                </p>
              </div>

              <div className="mx-auto w-full max-w-md lg:max-w-none">
                <MobileProductFilterWrapper
                  categories={categories as string[]}
                  brands={brands as string[]}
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
              {/* Filters Sidebar */}
              <aside className="hidden lg:block w-full lg:w-64 shrink-0">
                <ProductFilters
                  categories={categories as string[]}
                  brands={brands as string[]}
                  currentCategory={params.category}
                  currentBrand={params.brand}
                  currentSort={params.sort}
                  currentMinPrice={params.minPrice}
                  currentMaxPrice={params.maxPrice}
                  currentDiscount={params.discount}
                />
              </aside>

              {/* Products Grid */}
              <div className="flex-1">
                <ProductsGrid products={products || []} />
              </div>
            </div>
          </div>
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}