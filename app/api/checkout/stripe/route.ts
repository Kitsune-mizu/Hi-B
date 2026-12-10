import { NextResponse, type NextRequest } from "next/server";
import { getAuthenticatedUserSession } from "@/lib/supabase/auth-session";
import { createAdminClient } from "@/lib/supabase/server";
import {
  DEFAULT_EXTERNAL_TIMEOUT_MS,
  ExternalTimeoutError,
  fetchWithTimeoutAndRetry,
} from "@/lib/resilience/external-fetch";
import { CircuitBreakerOpenError } from "@/lib/resilience/circuit-breaker";
import { recordStripeTransactionInitiated } from "@/lib/payments/reconciliation";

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

    const body = await request.json().catch(() => null);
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

    if (order.status !== "pending") {
      return NextResponse.json(
        { error: "Order is not awaiting payment" },
        { status: 409 },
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

    const stripeResponse = await fetchWithTimeoutAndRetry(
      "https://api.stripe.com/v1/checkout/sessions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${stripeSecretKey}`,
          "Content-Type": "application/x-www-form-urlencoded",
          "Idempotency-Key": `checkout-session-${order.id}`,
        },
        body: params.toString(),
      },
      {
        timeoutMs: DEFAULT_EXTERNAL_TIMEOUT_MS,
        idempotent: true,
        maxAttempts: 2,
        baseDelayMs: 400,
        circuitBreakerName: "stripe",
        context: "stripe:create-checkout-session",
      },
    );

    const session = (await stripeResponse.json().catch(() => null)) as
      | { id?: string; url?: string; payment_intent?: string | null; error?: { message?: string } }
      | null;

    if (!stripeResponse.ok || !session?.url || !session?.id) {
      const message = session?.error?.message || "Failed to initialize payment session";
      console.error("[STRIPE CHECKOUT] Error:", message);
      return NextResponse.json({ error: message }, { status: 400 });
    }

    const adminSupabase = createAdminClient();
    await recordStripeTransactionInitiated(adminSupabase, {
      orderId: order.id,
      sessionId: session.id,
      amountCents: amountInCents,
      currency: "USD",
      paymentIntentId: typeof session.payment_intent === "string" ? session.payment_intent : null,
    });

    return NextResponse.json({
      configured: true,
      sessionId: session.id,
      checkoutUrl: session.url,
    });
  } catch (error) {
    if (error instanceof ExternalTimeoutError) {
      console.error("[STRIPE CHECKOUT] Timeout:", error.message);
      return NextResponse.json(
        { error: "Payment provider timed out. Please retry in a moment." },
        { status: 504 },
      );
    }
    if (error instanceof CircuitBreakerOpenError) {
      console.warn("[STRIPE CHECKOUT] Circuit breaker open:", error.message);
      return NextResponse.json(
        { error: "Payment service is temporarily unavailable. Please try again shortly." },
        { status: 503 },
      );
    }
    console.error("[STRIPE CHECKOUT] Unexpected error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
