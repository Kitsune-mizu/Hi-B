import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyAccentCard } from "@/components/ui/empty-accent-card";
import { ProductCard } from "@/components/products/product-card";
import { Card, CardContent } from "@/components/ui/card";
import { Heart, Compass } from "lucide-react";

export const metadata = {
  title: "My Wishlist | Hikaru Bouken",
  description: "Your saved products",
};

export default async function WishlistPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/auth/login");
  }

  const { data: wishlistItems } = await supabase
    .from("wishlist")
    .select(
      `
      id,
      products (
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
      )
    `,
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  const products =
    wishlistItems?.map((item: any) => item.products).filter(Boolean) || [];

  return (
    <div>
      {/* Title Header - Format diubah ke | TEXT UPPERCASE / text jepang */}
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-2">
          <span className="h-0.5 w-6 bg-red-600 rounded-full" />
          <span className="font-mono text-[10px] font-bold tracking-[0.25em] text-slate-400 uppercase">
            SAVED-GEAR // ARCHIVE
          </span>
          <span className="inline-flex items-center gap-1 rounded bg-[#FFE600] px-1.5 py-0.5 font-mono text-[9px] font-black tracking-wider text-slate-950 uppercase shadow-xs">
            WISHLIST
          </span>
        </div>
        <h1 className="font-heading text-2xl sm:text-3xl font-bold mb-2 flex flex-wrap items-baseline gap-y-1 uppercase">
          <span className="text-red-600 mr-2 select-none normal-case">|</span>
          MY WISHLIST <span className="text-red-600 mx-2 font-bold normal-case">/</span> <span className="normal-case text-lg sm:text-2xl font-bold text-slate-700">お気に入り</span>
        </h1>
        <p className="text-xs font-medium text-slate-400 uppercase tracking-wider pl-4">Items you&apos;ve saved for later</p>
      </div>

      {products.length > 0 ? (
        <div>
          {/* Grid Area */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6 mb-8">
            {products.map((product: any) => (
              <ProductCard
                key={product.id}
                product={product}
                isInWishlist={true}
                showActions={false}
              />
            ))}
          </div>
          
          {/* Simple Horizontal Explore Banner with Kanji Accent */}
          <div className="relative overflow-hidden w-full border border-slate-200/60 shadow-sm rounded-2xl bg-white px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-4 select-none">
            <div className="relative z-10 flex items-center gap-3.5 text-center sm:text-left">
              <div className="hidden sm:flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100/80 border border-slate-200/70 text-slate-400">
                <Compass className="h-4 w-4" />
              </div>
              <div>
                <p className="font-bold text-xs text-slate-900 uppercase tracking-wide flex flex-wrap items-center justify-center sm:justify-start gap-x-1.5">
                  <span>Ready to explore more adventure gear?</span>
                  <span className="text-red-600 font-bold">/</span>
                  <span className="font-bold text-slate-400 text-[11px] normal-case">冒険ギア探索</span>
                </p>
                <p className="text-[11px] font-medium text-slate-400 mt-0.5">
                  さらなる冒険アイテムを見つけよう
                </p>
              </div>
            </div>
            <Button
              asChild
              variant="outline"
              className="relative z-10 shrink-0 h-9 px-5 rounded-full border-slate-200 bg-white text-slate-800 hover:bg-slate-100 hover:text-slate-950 hover:border-slate-300 text-xs font-bold uppercase tracking-wider transition-colors shadow-2xs"
            >
              <Link href="/products">Continue Shopping</Link>
            </Button>
            <span
              aria-hidden="true"
              className="pointer-events-none select-none absolute -bottom-4 right-28 text-[72px] font-black leading-none text-slate-100/80"
            >
              冒
            </span>
          </div>
        </div>
      ) : (
        /* Empty State View */
        <EmptyAccentCard
          icon={<Heart className="h-5 w-5" />}
          title="Your Wishlist is Empty"
          japaneseTitle="ウィッシュリスト空"
          japaneseSubtitle="お気に入りの商品がありません"
          description="Save products you love for later. Start adding premium items to your adventure list!"
          kanjiWatermark="願"
          action={
            <Button
              asChild
              variant="outline"
              className="h-9 px-5 rounded-full border-slate-200 bg-white text-slate-800 hover:bg-slate-100 hover:text-slate-950 hover:border-slate-300 text-xs font-bold uppercase tracking-wider shadow-2xs"
            >
              <Link href="/products">Explore Products</Link>
            </Button>
          }
        />
      )}
    </div>
  );
}