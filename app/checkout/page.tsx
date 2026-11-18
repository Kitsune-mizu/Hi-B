import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { CheckoutForm } from "@/components/checkout/checkout-form";
import { OrderSummary } from "@/components/checkout/order-summary";
import { calculateTotal } from "@/lib/helpers/tax-helpers";
import type { ProfileEntry } from "@/lib/database-types";

export const metadata = {
  title: "Checkout | Hikaru Bouken",
  description: "Complete your order",
};

export default async function CheckoutPage() {
  const supabase = await createClient();

  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  if (!authUser) {
    redirect("/auth/login?redirect=/checkout");
  }

  // Get user profile
  const { data: user } = await supabase
    .from("users")
    .select("*")
    .eq("id", authUser.id)
    .single();

  // Get profile entries
  const { data: profileEntries } = await supabase
    .from("user_profile_entries")
    .select("*")
    .eq("user_id", authUser.id)
    .order("entry_type", { ascending: true })
    .order("is_primary", { ascending: false });

  // Get cart items
  const { data: cartItems } = await supabase
    .from("cart")
    .select(
      `
      id,
      quantity,
      product_id,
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
    .eq("user_id", authUser.id);

  if (!cartItems || cartItems.length === 0) {
    redirect("/cart");
  }

  const cartCount = cartItems.length;

  // Calculate totals
  // FIX 1: Handle `products` if returned as an array by Supabase
  const subtotal = cartItems.reduce((sum, item) => {
    const productData = Array.isArray(item.products)
      ? item.products[0]
      : item.products;
    const product = productData as unknown as { price: number; discount_price?: number | null } | null;
    const price = product?.discount_price && product.discount_price < product.price
      ? product.discount_price
      : product?.price || 0;
    return sum + price * item.quantity;
  }, 0);

  // Use tax-helpers for calculation
  const { taxAmount, shippingCost, totalPrice } = calculateTotal(
    subtotal,
    undefined, // Default state for tax
    subtotal >= 100 ? "standard" : "standard" // Logic for free shipping
  );

  // Override shipping cost if subtotal >= 100 (Free Shipping)
  const finalShipping = subtotal >= 100 ? 0 : shippingCost;
  const finalTotal = subtotal + taxAmount + finalShipping;

  return (
    <div className="flex min-h-screen flex-col">
      <Header cartCount={cartCount} />
      <main className="flex-1">
        <div className="container mx-auto px-4 py-12 max-w-7xl">
          <div className="flex items-center gap-4 mb-10">
            <div className="h-10 w-1 bg-red-600" />
            <h1 className="font-heading text-4xl font-bold tracking-tight uppercase">
              Checkout <span className="text-red-600">/</span> 決済
            </h1>
          </div>

          <div className="grid lg:grid-cols-3 gap-12">
            {/* Checkout Form */}
            <div className="lg:col-span-2 space-y-8">
              <CheckoutForm
                user={user}
                cartItems={cartItems as any}
                total={finalTotal}
              />
            </div>

            {/* Order Summary */}
            <div className="lg:col-span-1">
              <div className="sticky top-24">
                <OrderSummary
                  items={cartItems as any}
                  subtotal={subtotal}
                  shipping={finalShipping}
                  tax={taxAmount}
                  total={finalTotal}
                />
              </div>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
