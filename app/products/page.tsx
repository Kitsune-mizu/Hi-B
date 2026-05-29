import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { ProductsGrid } from "@/components/products/products-grid";
import { ProductFilters } from "@/components/products/product-filters";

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

  // Redirect admin ke dashboard
  if (authUser) {
    const metadataRole = authUser.app_metadata?.role || authUser.user_metadata?.role;
    if (metadataRole === "admin") {
      redirect("/admin/dashboard");
    }
  }

  let cartCount = 0;

  if (authUser) {
    const { count } = await supabase
      .from("cart")
      .select("id", { count: "exact", head: true })
      .eq("user_id", authUser.id);

    cartCount = count || 0;
  }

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

  if (params.search && params.search.trim() !== "") {
    const q = params.search.trim();
    query = query.or(`name.ilike.%${q}%,description.ilike.%${q}%`);
  }

  if (params.minPrice) {
    // Filter by effective price (discount_price if available, else regular price)
    const minPrice = parseFloat(params.minPrice);
    query = query.or(`price.gte.${minPrice},discount_price.gte.${minPrice}`);
  }

  if (params.maxPrice) {
    // Filter by effective price (discount_price if available, else regular price)
    const maxPrice = parseFloat(params.maxPrice);
    query = query.or(`price.lte.${maxPrice},discount_price.lte.${maxPrice}`);
  }

  // Discount filter
  if (params.discount === "on-sale") {
    query = query.gt("discount_price", 0);
  } else if (params.discount === "regular-price") {
    query = query.or("discount_price.is.null,discount_price.eq.0");
  }

  // Sorting - DISESUAIKAN: Sekarang mencocokkan string "name-asc" dan "name-desc" dari ProductFilters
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

  const { data: products } = await query;

  // Extract categories and brands from the filtered products - no additional query needed
  const categories = [
    ...new Set(products?.map((p) => p.category).filter(Boolean)),
  ];
  const brands = [...new Set(products?.map((p) => p.brand).filter(Boolean))];

  return (
    <div className="flex min-h-screen flex-col">
      <Header cartCount={cartCount} />
      <main className="flex-1">
        <Suspense fallback={
          <div className="flex items-center justify-center p-12">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-neutral-200 border-t-neutral-900" />
          </div>
        }>
          <div className="container mx-auto px-4 py-8">
            {/* Page Header - Disesuaikan menjadi format | TEXT UPPERCASE / text jepang */}
            <div className="mb-8">
              <h1 className="font-heading text-3xl font-bold flex items-center uppercase">
                <span className="text-red-600 mr-2 select-none normal-case">|</span>
                {params.category ? params.category : "ALL PRODUCTS"}{" "}
                <span className="text-red-600 mx-2 font-bold normal-case">/</span>{" "}
                <span className="normal-case text-2xl font-bold text-slate-700">商品一覧</span>
              </h1>
              <p className="mt-2 text-muted-foreground pl-4">
                {products?.length || 0} products found
              </p>
            </div>

            <div className="flex flex-col lg:flex-row gap-8">
              {/* Filters Sidebar */}
              <aside className="w-full lg:w-64 shrink-0">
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