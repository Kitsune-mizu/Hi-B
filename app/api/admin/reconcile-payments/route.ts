import { NextRequest, NextResponse } from "next/server";
import { requireAdminApiSession } from "@/lib/supabase/admin-auth";
import { createAdminClient } from "@/lib/supabase/server";
import { reconcilePendingStripePayments } from "@/lib/payments/reconciliation";
import {
  getIntegrationQueueSnapshot,
  requeueDeadLetterItem,
} from "@/lib/resilience/job-queue";
import { getAllCircuitBreakerSnapshots } from "@/lib/resilience/circuit-breaker";
import { isMissingRelationError } from "@/lib/helpers/inventory-ledger";

export async function GET() {
  try {
    const auth = await requireAdminApiSession("payments");
    if (!auth.ok) {
      return auth.response;
    }

    const adminSupabase = createAdminClient();

    const [queueSnapshot, txRes] = await Promise.all([
      getIntegrationQueueSnapshot(adminSupabase),
      adminSupabase
        .from("payment_transactions")
        .select("id, order_id, provider, provider_session_id, provider_payment_intent_id, status, amount_cents, currency, reconciled_at, last_error, created_at")
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

    const transactionsAvailable = !(txRes.error && isMissingRelationError(txRes.error));

    return NextResponse.json({
      success: true,
      stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY?.trim()),
      circuitBreakers: getAllCircuitBreakerSnapshots(),
      queue: queueSnapshot,
      transactionsAvailable,
      transactions: transactionsAvailable ? txRes.data || [] : [],
    });
  } catch (error) {
    console.error("[ADMIN RECONCILE PAYMENTS] GET error:", error);
    return NextResponse.json(
      { error: "Failed to load payment reconciliation status" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdminApiSession("payments");
    if (!auth.ok) {
      return auth.response;
    }

    const body = (await request.json().catch(() => ({}))) as {
      action?: string;
      dlqId?: string;
    };
    const adminSupabase = createAdminClient();

    if (body.action === "requeue_dlq" && typeof body.dlqId === "string" && body.dlqId.trim()) {
      const result = await requeueDeadLetterItem(
        adminSupabase,
        body.dlqId.trim(),
        auth.user.id,
      );
      if (!result.ok) {
        return NextResponse.json({ error: result.error }, { status: 404 });
      }
      return NextResponse.json({ success: true, requeued: true });
    }

    const summary = await reconcilePendingStripePayments(adminSupabase, { limit: 25 });
    return NextResponse.json({
      success: true,
      summary,
      executedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[ADMIN RECONCILE PAYMENTS] POST error:", error);
    return NextResponse.json(
      { error: "Failed to execute payment reconciliation" },
      { status: 500 },
    );
  }
}
