import { createClient } from "@/lib/supabase/server";
import { OrdersList } from "@/components/account/orders-list";

export const metadata = {
  title: "My Orders | Hikaru Bouken",
  description: "View your order history",
};

export default async function OrdersPage() {
  const supabase = await createClient();

  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  const { data: orders } = await supabase
    .from("orders")
    .select(
      `
      id,
      order_number,
      total_price,
      status,
      created_at,
      payment_method,
      shipping_address,
      shipping_method,
      invoice_url,
      cancel_reason,
      user_id,
      order_items (
        id,
        order_id,
        product_id,
        quantity,
        price,
        products (name, slug, image_url)
      )
    `,
    )
    .eq("user_id", authUser!.id)
    .order("created_at", { ascending: false });

  return <OrdersList orders={orders || []} />;
}
