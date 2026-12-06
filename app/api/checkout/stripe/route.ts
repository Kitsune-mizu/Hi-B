import { NextResponse, type NextRequest } from "next/server";
import { getAuthenticatedUserSession } from "@/lib/supabase/auth-session";

export async function POST(request: NextRequest) {
  try {
    const auth = await getAuthenticatedUserSession();
    if (!auth.ok) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const stripeSecretKey = process.env.STRIPE_SECRET_KEY?.trim();
    if (!stripeSecretKey) {
      return NextResponse.json({
        configured: false,
        checkoutUrl: null,
      });
    }

    const body = await request.json();
    const orderId = typeof body?.orderId === "string" ? body.orderId.trim() : "";

    if (!orderId) {
      return NextResponse.json({ error: "orderId is required" }, { status: 400 });
    }

    const { supabase, user } = auth;

    const { data: order, error: orderError } = await supabase
      .from("orders")
      .select("id, order_number, total_price, status, payment_method")
      .eq("id", orderId)
      .eq("user_id", user.id)
      .single();

    if (orderError || !order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    if (order.payment_method !== "card") {
      return NextResponse.json(
        { error: "Order does not require card payment" },
        { status: 400 },
      );
    }

    const origin =
      process.env.NEXT_PUBLIC_APP_URL?.trim() ||
      request.headers.get("origin") ||
      "http://localhost:3000";

    const amountInCents = Math.max(50, Math.round(Number(order.total_price) * 100));

    const params = new URLSearchParams();
    params.set("mode", "payment");
    params.set("success_url", `${origin}/checkout/success?orderId=${encodeURIComponent(order.id)}&payment=paid`);
    params.set("cancel_url", `${origin}/account/orders/${encodeURIComponent(order.id)}?payment=cancelled`);
    params.set("client_reference_id", order.id);
    if (user.email) {
      params.set("customer_email", user.email);
    }
    params.set("metadata[order_id]", order.id);
    params.set("metadata[order_number]", order.order_number);
    params.set("metadata[user_id]", user.id);
    params.set("line_items[0][quantity]", "1");
    params.set("line_items[0][price_data][currency]", "usd");
    params.set("line_items[0][price_data][unit_amount]", String(amountInCents));
    params.set(
      "line_items[0][price_data][product_data][name]",
      `Hikaru Bouken Order #${order.order_number}`,
    );

    const stripeResponse = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${stripeSecretKey}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params.toString(),
    });

    const session = (await stripeResponse.json().catch(() => null)) as
      | { id?: string; url?: string; error?: { message?: string } }
      | null;

    if (!stripeResponse.ok || !session?.url) {
      const message = session?.error?.message || "Failed to initialize payment session";
      console.error("[STRIPE CHECKOUT] Error:", message);
      return NextResponse.json({ error: message }, { status: 400 });
    }

    return NextResponse.json({
      configured: true,
      sessionId: session.id,
      checkoutUrl: session.url,
    });
  } catch (error) {
    console.error("[STRIPE CHECKOUT] Unexpected error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
