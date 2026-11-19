import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { CheckoutContent } from "@/components/checkout/checkout-content";
import type { CheckoutCartItem } from "@/components/checkout/checkout-form";
import {
  DEFAULT_CHECKOUT_TAX_RATE,
  getCheckoutUnitPrice,
} from "@/lib/helpers/checkout-pricing";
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

  const checkoutCartItems: CheckoutCartItem[] = cartItems.map((item) => {
    const productData = Array.isArray(item.products)
      ? item.products[0]
      : item.products;

    return {
      id: item.id,
      product_id: item.product_id,
      quantity: item.quantity,
      products: productData
        ? (productData as unknown as CheckoutCartItem["products"])
        : null,
    };
  });

  const cartCount = checkoutCartItems.length;

  const subtotal = checkoutCartItems.reduce((sum, item) => {
    const product = item.products;
    const price = product
      ? getCheckoutUnitPrice(product.price, product.discount_price)
      : 0;
    return sum + price * item.quantity;
  }, 0);

  const taxAmount = Number(
    (subtotal * DEFAULT_CHECKOUT_TAX_RATE).toFixed(2),
  );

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

          <CheckoutContent
            user={user}
            cartItems={checkoutCartItems}
            subtotal={subtotal}
            taxAmount={taxAmount}
          />
        </div>
      </main>
      <Footer />
    </div>
  );
}
