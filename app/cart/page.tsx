import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { CartItems } from "@/components/cart/cart-items";
import { CartSummary } from "@/components/cart/cart-summary";
import { Button } from "@/components/ui/button";
import { ShoppingBag } from "lucide-react";
import { EmptyAccentCard } from "@/components/ui/empty-accent-card";
import { CyberGridBackdrop, CyberHudLines, HankoStamp } from "@/components/ui/neo-tokyo-accents";

export const metadata = {
  title: "Shopping Cart | Hikaru Bouken",
  description: "Review your cart and proceed to checkout",
};

export default async function CartPage() {
  const supabase = await createClient();

  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  if (!authUser) {
    redirect("/auth/login?redirect=/cart");
  }

  // Get cart items with product details
  const { data: cartItems } = await supabase
    .from("cart")
    .select(
      `
      id,
      quantity,
      product_id,
      user_id,
      created_at,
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
    `
    )
    .eq("user_id", authUser.id)
    .order("created_at", { ascending: false });

  const cartCount = cartItems?.length || 0;

  // Normalize cart items to ensure products are included
  const normalizedCartItems = cartItems?.map((item: any) => ({
    ...item,
    product: Array.isArray(item.products) ? item.products[0] : item.products,
  })) || [];

  // Calculate totals
  const subtotal =
    normalizedCartItems.reduce((sum, item) => {
      const product = item.product as unknown as { price: number; discount_price?: number | null } | null;
      const price = product?.discount_price && product.discount_price < product.price
        ? product.discount_price
        : product?.price || 0;
      return sum + price * item.quantity;
    }, 0) || 0;

  const shipping = subtotal >= 100 ? 0 : 9.99;
  const total = subtotal + shipping;

  return (
    <div className="flex min-h-screen flex-col">
      <Header cartCount={cartCount} />
      <main className="flex-1 relative overflow-hidden bg-slate-50/35">
        <CyberGridBackdrop />
        <CyberHudLines code="CART // LOADOUT-BAY" japaneseTag="カート" />

        {/* Background Kanji Watermarks & Hanko Stamp */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 overflow-hidden z-0"
        >
          <span className="absolute -right-6 top-8 text-[200px] font-black text-slate-200/45 leading-none tracking-tighter">
            補給
          </span>
          <span className="absolute -left-10 bottom-16 text-[190px] font-black text-slate-200/35 leading-none tracking-tighter">
            籠
          </span>
          <div className="hidden xl:block absolute right-10 top-10">
            <HankoStamp
              topChar="補給"
              bottomChar="準備"
              subLabel="CART.BAY"
              className="-rotate-6 bg-white/80"
            />
          </div>
        </div>

        <div className="container mx-auto px-4 py-8 relative z-10">
          {/* Title Header */}
          <div className="mb-8">
            <div className="flex items-center gap-2 mb-2">
              <span className="h-0.5 w-6 bg-red-600 rounded-full" />
              <span className="font-mono text-[10px] font-bold tracking-[0.25em] text-slate-400 uppercase">
                CART-BAY // INDEX
              </span>
              <span className="inline-flex items-center gap-1 rounded bg-[#FFE600] px-1.5 py-0.5 font-mono text-[9px] font-black tracking-wider text-slate-950 uppercase shadow-xs">
                LOADOUT
              </span>
            </div>
            <h1 className="font-heading text-3xl font-bold flex items-center uppercase">
              <span className="text-red-600 mr-2 select-none normal-case">|</span>
              SHOPPING CART <span className="text-red-600 mx-2 font-bold normal-case">/</span>{" "}
              <span className="normal-case text-2xl font-bold text-slate-700">ショッピングカート</span>
            </h1>
          </div>

          {cartItems && cartItems.length > 0 ? (
            <div className="grid lg:grid-cols-3 gap-8">
              {/* Cart Items */}
              <div className="lg:col-span-2">
                <CartItems items={normalizedCartItems} />
              </div>

              {/* Cart Summary */}
              <div className="lg:col-span-1">
                <CartSummary
                  subtotal={subtotal}
                  shipping={shipping}
                  total={total}
                  itemCount={cartCount}
                />
              </div>
            </div>
          ) : (
            <EmptyAccentCard
              icon={<ShoppingBag className="h-5 w-5" />}
              title="Your Cart is Empty"
              japaneseTitle="カート空"
              japaneseSubtitle="カートに商品が入っていません"
              description="Looks like you haven't added anything to your cart yet."
              kanjiWatermark="籠"
              action={
                <Button
                  asChild
                  variant="outline"
                  className="h-9 px-5 rounded-full border-slate-200 bg-white text-slate-800 hover:bg-slate-50 hover:text-slate-900 hover:border-slate-300 text-xs font-bold uppercase tracking-wider shadow-2xs"
                >
                  <Link href="/products">Continue Shopping</Link>
                </Button>
              }
            />
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}