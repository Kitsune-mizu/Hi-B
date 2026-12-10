import { NextResponse, type NextRequest } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/server";
import { markOrderPaidIdempotently } from "@/lib/payments/reconciliation";
import { isMissingRelationError } from "@/lib/helpers/inventory-ledger";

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
      id?: string;
      type?: string;
      data?: {
        object?: {
          id?: string;
          client_reference_id?: string;
          payment_status?: string;
          payment_intent?: string | { id?: string } | null;
          metadata?: {
            order_id?: string;
            order_number?: string;
            user_id?: string;
          };
        };
      };
    };

    const session = event.data?.object;
    const orderId = session?.metadata?.order_id || session?.client_reference_id;
    const sessionId = session?.id || null;
    const paymentIntentId =
      typeof session?.payment_intent === "string"
        ? session.payment_intent
        : session?.payment_intent?.id || null;

    if (event.type === "checkout.session.completed") {
      if (orderId && session?.payment_status === "paid") {
        const adminSupabase = createAdminClient();
        await markOrderPaidIdempotently(adminSupabase, {
          orderId,
          sessionId,
          paymentIntentId,
          eventId: event.id || null,
          source: "webhook",
        });
      }
    } else if (event.type === "checkout.session.expired" && sessionId) {
      const adminSupabase = createAdminClient();
      const { error } = await adminSupabase
        .from("payment_transactions")
        .update({
          status: "expired",
          last_event_id: event.id || null,
          reconciled_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("provider_session_id", sessionId);

      if (error && !isMissingRelationError(error)) {
        console.error("[STRIPE WEBHOOK] Failed updating expired session:", error);
      }
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("[STRIPE WEBHOOK] Error:", error);
    return NextResponse.json({ error: "Webhook handler failed" }, { status: 500 });
  }
}
