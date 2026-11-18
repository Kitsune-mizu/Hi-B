import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { CartItems } from "@/components/cart/cart-items";
import { CartSummary } from "@/components/cart/cart-summary";
import { Button } from "@/components/ui/button";
import { ShoppingBag } from "lucide-react";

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

  // Get user profile
  const { data: user } = await supabase
    .from("users")
    .select("*")
    .eq("id", authUser.id)
    .single();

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
      <main className="flex-1">
        <div className="container mx-auto px-4 py-8">
          {/* Title Header - Disesuaikan menjadi format | TEXT UPPERCASE / text jepang */}
          <h1 className="font-heading text-3xl font-bold mb-8 flex items-center uppercase">
            <span className="text-red-600 mr-2 select-none normal-case">|</span>
            SHOPPING CART <span className="text-red-600 mx-2 font-bold normal-case">/</span> <span className="normal-case text-2xl font-bold text-slate-700">ショッピングカート</span>
          </h1>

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
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="rounded-full bg-muted p-6 mb-6">
                <ShoppingBag className="h-12 w-12 text-muted-foreground" />
              </div>
              <h2 className="font-heading text-xl font-semibold mb-2">
                Your cart is empty
              </h2>
              <p className="text-muted-foreground mb-6">
                Looks like you haven&apos;t added anything to your cart yet.
              </p>
              <Button asChild>
                <Link href="/products">Continue Shopping</Link>
              </Button>
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}