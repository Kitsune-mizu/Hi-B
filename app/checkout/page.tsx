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
import {
  getLegacyAddress,
  parseAddressEntry,
  type AddressEntryRow,
} from "@/lib/account/address-utils";
import { CyberGridBackdrop, CyberHudLines, HankoStamp } from "@/components/ui/neo-tokyo-accents";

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

  const [{ data: user }, { data: addressRows }, { data: cartItems }] =
    await Promise.all([
      supabase
        .from("users")
        .select("*")
        .eq("id", authUser.id)
        .single(),
      supabase
        .from("user_profile_entries")
        .select("id, entry_value, label, is_primary, created_at")
        .eq("user_id", authUser.id)
        .eq("entry_type", "address")
        .order("created_at", { ascending: true }),
      supabase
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
        .eq("user_id", authUser.id),
    ]);

  if (!cartItems || cartItems.length === 0) {
    redirect("/cart");
  }

  const addresses = addressRows?.length
    ? addressRows.map((row) => parseAddressEntry(row as AddressEntryRow))
    : [getLegacyAddress(user)].filter((address) => address !== null);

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
      <main className="flex-1 relative overflow-hidden bg-slate-50/35">
        <CyberGridBackdrop />
        <CyberHudLines code="CHECKOUT // AUTH-GATE" japaneseTag="決済" />

        {/* Background Kanji Watermarks & Hanko Stamp */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 overflow-hidden z-0"
        >
          <span className="absolute -right-6 top-8 text-[200px] font-black text-slate-200/45 leading-none tracking-tighter">
            決済
          </span>
          <span className="absolute -left-10 bottom-16 text-[190px] font-black text-slate-200/35 leading-none tracking-tighter">
            認証
          </span>
          <div className="hidden xl:block absolute right-10 top-10">
            <HankoStamp
              topChar="決済"
              bottomChar="承認"
              subLabel="PAY.GATE"
              className="-rotate-6 bg-white/80"
            />
          </div>
        </div>

        <div className="container mx-auto px-4 py-10 max-w-7xl relative z-10">
          <div className="mb-10">
            <div className="flex items-center gap-2 mb-2">
              <span className="h-0.5 w-6 bg-red-600 rounded-full" />
              <span className="font-mono text-[10px] font-bold tracking-[0.25em] text-slate-400 uppercase">
                PAY-GATE // INDEX
              </span>
            </div>
            <h1 className="font-heading text-3xl sm:text-4xl font-bold tracking-tight flex items-center uppercase">
              <span className="text-red-600 mr-2.5 select-none normal-case">|</span>
              CHECKOUT <span className="text-red-600 mx-2 font-bold normal-case">/</span>{" "}
              <span className="normal-case text-2xl sm:text-3xl font-bold text-slate-700">決済</span>
            </h1>
          </div>

          <CheckoutContent
            user={user}
            addresses={addresses}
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