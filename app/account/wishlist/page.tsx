import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/ui/empty";
import { ProductCard } from "@/components/products/product-card";
import { Card, CardContent } from "@/components/ui/card";
import { Heart } from "lucide-react";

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
        <h1 className="font-heading text-3xl font-bold mb-2 flex items-center uppercase">
          <span className="text-red-600 mr-2 select-none normal-case">|</span>
          MY WISHLIST <span className="text-red-600 mx-2 font-bold normal-case">/</span> <span className="normal-case text-2xl font-bold text-slate-700">お気に入り</span>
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
          
          {/* PEMBARUAN: Dibungkus Card Rounded-2xl Sederhana & Modern */}
          <Card className="max-w-md mx-auto border-slate-200/60 shadow-sm rounded-2xl bg-white overflow-hidden">
            <CardContent className="p-6 text-center space-y-4">
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                Ready to explore more adventure gear?
              </p>
              <Button asChild className="w-full bg-slate-900 text-white hover:bg-slate-800 h-10 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors shadow-sm">
                <Link href="/products">Continue Shopping</Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      ) : (
        /* Empty State View */
        <Empty title="">
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <div className="rounded-2xl bg-slate-50 border border-slate-100 p-4 mb-4">
              <Heart className="h-6 w-6 text-slate-300" />
            </div>
            <h3 className="font-bold text-sm text-slate-900 mb-1 uppercase tracking-wide">
              Your Wishlist is Empty <span className="text-red-600 font-normal">/</span> <span className="font-medium text-slate-400 text-xs normal-case">リストは空です</span>
            </h3>
            <p className="text-xs font-medium text-slate-400 mb-6 max-w-xs leading-relaxed">
              Save products you love for later. Start adding premium items to your adventure list!
            </p>
            <Button asChild className="bg-slate-900 text-white hover:bg-slate-800 h-10 px-5 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors shadow-sm">
              <Link href="/products">Explore Products</Link>
            </Button>
          </div>
        </Empty>
      )}
    </div>
  );
}