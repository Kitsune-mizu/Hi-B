import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { ProductDetails } from "@/components/products/product-details";
import { ProductReviews } from "@/components/products/product-reviews";
import { RelatedProducts } from "@/components/products/related-products";
import { CyberGridBackdrop, CyberHudLines, HankoStamp } from "@/components/ui/neo-tokyo-accents";
import { CyberCursor } from "@/components/auth/cyber-cursor";

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: ProductPageProps) {
  const { slug } = await params;
  const supabase = await createClient();

  const { data: product } = await supabase
    .from("products")
    .select("name, description")
    .eq("slug", slug)
    .single();

  if (!product) {
    return { title: "Product Not Found" };
  }

  return {
    title: `${product.name} | Hikaru Bouken`,
    description: product.description || `Shop ${product.name} at Hikaru Bouken`,
  };
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const supabase = await createClient();

  // Get current user for cart count
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  let cartCount = 0;
  let isInWishlist = false;

  if (authUser) {
    const { count } = await supabase
      .from("cart")
      .select("id", { count: "exact", head: true })
      .eq("user_id", authUser.id);

    cartCount = count || 0;
  }

  // Get product
  const { data: product } = await supabase
    .from("products")
    .select("*")
    .eq("slug", slug)
    .single();

  if (!product) {
    notFound();
  }

  // Check if in wishlist
  if (authUser) {
    const { data: wishlistItem } = await supabase
      .from("wishlist")
      .select("id")
      .eq("user_id", authUser.id)
      .eq("product_id", product.id)
      .single();

    isInWishlist = !!wishlistItem;
  }

  // Get reviews without exposing the users table
  const { data: reviewRows, error: reviewsError } = await supabase
    .from("reviews")
    .select("*")
    .eq("product_id", product.id)
    .order("created_at", { ascending: false });

  if (reviewsError) {
    console.error("Failed to load reviews:", reviewsError.message);
  }

  // Check delivered orders for this product to gate review creation (1 review per delivered order)
  let hasDeliveredOrder = false;
  let remainingReviewCount = 0;

  if (authUser) {
    const { data: deliveredItems } = await supabase
      .from("order_items")
      .select("order_id, orders!inner(id, user_id, status)")
      .eq("product_id", product.id)
      .eq("orders.user_id", authUser.id)
      .eq("orders.status", "delivered");

    const deliveredOrderIds = Array.from(
      new Set(
        (deliveredItems ?? [])
          .map((item) => item.order_id)
          .filter((id): id is string => typeof id === "string"),
      ),
    );

    hasDeliveredOrder = deliveredOrderIds.length > 0;

    const userReviews = (reviewRows ?? []).filter(
      (review) => review.user_id === authUser.id,
    );

    const reviewedOrderIds = new Set(
      userReviews
        .map((review) => review.order_id)
        .filter((id): id is string => typeof id === "string"),
    );

    const legacyUnlinkedCount = userReviews.filter(
      (review) => !review.order_id,
    ).length;

    const unreviewedOrderIds = deliveredOrderIds.filter(
      (orderId) => !reviewedOrderIds.has(orderId),
    );

    remainingReviewCount = Math.max(
      0,
      unreviewedOrderIds.length - legacyUnlinkedCount,
    );
  }

  // Get only public author names for non-anonymous reviews
  const reviewAuthorIds = Array.from(
    new Set(
      (reviewRows ?? [])
        .filter((review) => !review.is_anonymous)
        .map((review) => review.user_id)
        .filter((id): id is string => typeof id === "string"),
    ),
  );

  let reviewAuthors: { id: string; name: string | null }[] = [];

  if (reviewAuthorIds.length > 0) {
    const { data, error } = await supabase
      .from("review_authors")
      .select("id, name")
      .in("id", reviewAuthorIds);

    if (error) {
      console.error("Failed to load review authors:", error.message);
    } else {
      reviewAuthors = data ?? [];
    }
  }

  const authorsById = new Map(
    reviewAuthors.map((author) => [author.id, author]),
  );

  // Preserve the existing `users` property expected by the review UI without leaking anonymous user_ids
  const reviews = (reviewRows ?? []).map((review) => {
    const isOwnReview = Boolean(authUser && review.user_id === authUser.id);
    return {
      ...review,
      user_id: review.is_anonymous && !isOwnReview ? null : review.user_id,
      is_own_review: isOwnReview,
      users:
        !review.is_anonymous && review.user_id
          ? authorsById.get(review.user_id) ?? null
          : null,
    };
  });

  // Get related products (same category)
  const { data: relatedProducts } = await supabase
    .from("products")
    .select("*")
    .eq("category", product.category)
    .neq("id", product.id)
    .limit(4);

  return (
    <div className="flex min-h-screen flex-col">
      <CyberCursor variant="light" />
      <Header cartCount={cartCount} />
      <main className="flex-1 relative overflow-hidden bg-slate-50/30">
        <CyberGridBackdrop />
        <CyberHudLines code="SPEC // ITEM-SHEET" japaneseTag="製品仕様" />

        {/* Background Kanji Watermarks & Hanko Stamp */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 overflow-hidden z-0"
        >
          <span className="absolute -right-8 top-10 text-[220px] font-black text-slate-200/45 leading-none tracking-tighter">
            製品
          </span>
          <span className="absolute -left-10 top-1/2 text-[190px] font-black text-slate-200/35 leading-none tracking-tighter">
            真
          </span>
          <div className="hidden xl:block absolute right-10 top-10">
            <HankoStamp
              topChar="品質"
              bottomChar="保証"
              subLabel="CERT.GEAR"
              className="rotate-6 bg-white/80"
            />
          </div>
        </div>

        <div className="container mx-auto px-4 py-8 relative z-10">
          <ProductDetails
            product={product}
            isInWishlist={isInWishlist}
            isLoggedIn={!!authUser}
          />

          <div className="mt-16">
            <ProductReviews
              productId={product.id}
              reviews={reviews || []}
              isLoggedIn={!!authUser}
              currentUserId={authUser?.id ?? null}
              hasDeliveredOrder={hasDeliveredOrder}
              remainingReviewCount={remainingReviewCount}
            />
          </div>

          {relatedProducts && relatedProducts.length > 0 && (
            <div className="mt-16">
              <RelatedProducts products={relatedProducts} />
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}