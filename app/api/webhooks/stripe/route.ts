import { NextResponse, type NextRequest } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/server";

function verifyStripeSignature(
  payload: string,
  signatureHeader: string | null,
  webhookSecret: string,
): boolean {
  if (!signatureHeader) return false;

  const parts = signatureHeader.split(",");
  let timestamp = "";
  const signatures: string[] = [];

  for (const part of parts) {
    const [key, value] = part.trim().split("=");
    if (key === "t" && value) timestamp = value;
    if (key === "v1" && value) signatures.push(value);
  }

  if (!timestamp || signatures.length === 0) return false;

  const timestampSeconds = Number(timestamp);
  const currentTimestampSeconds = Math.floor(Date.now() / 1000);
  const signatureToleranceSeconds = 300;

  if (
    !Number.isSafeInteger(timestampSeconds) ||
    Math.abs(currentTimestampSeconds - timestampSeconds) > signatureToleranceSeconds
  ) {
    return false;
  }

  const signedPayload = `${timestamp}.${payload}`;
  const expectedSig = createHmac("sha256", webhookSecret)
    .update(signedPayload, "utf8")
    .digest("hex");

  const expectedBuffer = Buffer.from(expectedSig, "hex");

  return signatures.some((sig) => {
    try {
      const sigBuffer = Buffer.from(sig, "hex");
      return (
        sigBuffer.length === expectedBuffer.length &&
        timingSafeEqual(sigBuffer, expectedBuffer)
      );
    } catch {
      return false;
    }
  });
}

export async function POST(request: NextRequest) {
  try {
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
    if (!webhookSecret) {
      return NextResponse.json(
        { error: "STRIPE_WEBHOOK_SECRET is not configured" },
        { status: 500 },
      );
    }

    const rawBody = await request.text();
    const signature = request.headers.get("stripe-signature");

    if (!verifyStripeSignature(rawBody, signature, webhookSecret)) {
      return NextResponse.json({ error: "Invalid Stripe signature" }, { status: 400 });
    }

    const event = JSON.parse(rawBody) as {
      type?: string;
      data?: {
        object?: {
          client_reference_id?: string;
          payment_status?: string;
          metadata?: {
            order_id?: string;
            order_number?: string;
            user_id?: string;
          };
        };
      };
    };

    if (event.type === "checkout.session.completed") {
      const session = event.data?.object;
      const orderId = session?.metadata?.order_id || session?.client_reference_id;

      if (orderId && session?.payment_status === "paid") {
        const adminSupabase = createAdminClient();

        const { data: updatedOrder } = await adminSupabase
          .from("orders")
          .update({
            status: "confirmed",
            updated_at: new Date().toISOString(),
          })
          .eq("id", orderId)
          .eq("status", "pending")
          .select("id, user_id, order_number")
          .maybeSingle();

        if (updatedOrder?.user_id) {
          await adminSupabase.from("notifications").insert({
            user_id: updatedOrder.user_id,
            title: "Payment Confirmed",
            message: `Your card payment for order #${updatedOrder.order_number} has been confirmed.`,
            type: "order",
            is_read: false,
            link: `/account/orders/${updatedOrder.id}`,
          });
        }
      }
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("[STRIPE WEBHOOK] Error:", error);
    return NextResponse.json({ error: "Webhook handler failed" }, { status: 500 });
  }
}
