import type { createAdminClient } from "@/lib/supabase/server";
import { isMissingRelationError } from "@/lib/helpers/inventory-ledger";
import {
  DEFAULT_EXTERNAL_TIMEOUT_MS,
  fetchWithTimeoutAndRetry,
} from "@/lib/resilience/external-fetch";
import {
  claimDueIntegrationJobs,
  enqueueIntegrationJob,
  failIntegrationJobWithBackoffOrDlq,
  markIntegrationJobCompleted,
} from "@/lib/resilience/job-queue";

export interface ReconciliationSummary {
  checked: number;
  confirmed: number;
  expired: number;
  queuedForRetry: number;
  movedToDlq: number;
  errors: number;
}

export async function recordStripeTransactionInitiated(
  adminSupabase: ReturnType<typeof createAdminClient>,
  input: {
    orderId: string;
    sessionId: string;
    amountCents: number;
    currency?: string;
    paymentIntentId?: string | null;
  },
): Promise<void> {
  try {
    const { error } = await adminSupabase.from("payment_transactions").upsert(
      {
        order_id: input.orderId,
        provider: "stripe",
        provider_session_id: input.sessionId,
        provider_payment_intent_id: input.paymentIntentId ?? null,
        status: "initiated",
        amount_cents: input.amountCents,
        currency: (input.currency || "USD").toUpperCase(),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "provider_session_id" },
    );

    if (error && !isMissingRelationError(error)) {
      console.error("[PaymentAudit] Failed to record initiated transaction:", error);
    }
  } catch (err) {
    if (!isMissingRelationError(err)) {
      console.error("[PaymentAudit] Unexpected error recording transaction:", err);
    }
  }
}

export async function markOrderPaidIdempotently(
  adminSupabase: ReturnType<typeof createAdminClient>,
  input: {
    orderId: string;
    sessionId?: string | null;
    paymentIntentId?: string | null;
    eventId?: string | null;
    source: "webhook" | "reconciliation";
  },
): Promise<{ transitioned: boolean }> {
  const nowIso = new Date().toISOString();

  const { data: updatedOrder } = await adminSupabase
    .from("orders")
    .update({
      status: "confirmed",
      updated_at: nowIso,
    })
    .eq("id", input.orderId)
    .eq("status", "pending")
    .select("id, user_id, order_number")
    .maybeSingle();

  if (input.sessionId) {
    await adminSupabase
      .from("payment_transactions")
      .update({
        status: "paid",
        provider_payment_intent_id: input.paymentIntentId ?? undefined,
        last_event_id: input.eventId ?? undefined,
        reconciled_at: nowIso,
        last_error: null,
        updated_at: nowIso,
      })
      .eq("provider_session_id", input.sessionId)
      .then(({ error }) => {
        if (error && !isMissingRelationError(error)) {
          console.error("[PaymentAudit] Failed updating transaction paid state:", error);
        }
      });
  }

  if (updatedOrder?.user_id) {
    await adminSupabase.from("notifications").insert({
      user_id: updatedOrder.user_id,
      title: "Payment Confirmed",
      message: `Your card payment for order #${updatedOrder.order_number} has been confirmed.`,
      type: "order",
      category: "order",
      priority: "normal",
      read_status: false,
      link: `/account/orders/${updatedOrder.id}`,
    });
    return { transitioned: true };
  }

  return { transitioned: false };
}

interface StripeSessionLookup {
  id?: string;
  status?: string;
  payment_status?: string;
  payment_intent?: string | { id?: string } | null;
  error?: { message?: string };
}

async function fetchStripeSessionStatus(
  sessionId: string,
  stripeSecretKey: string,
): Promise<StripeSessionLookup> {
  const response = await fetchWithTimeoutAndRetry(
    `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${stripeSecretKey}`,
      },
    },
    {
      timeoutMs: DEFAULT_EXTERNAL_TIMEOUT_MS,
      idempotent: true,
      maxAttempts: 3,
      baseDelayMs: 350,
      circuitBreakerName: "stripe",
      context: "stripe:reconcile-session",
    },
  );

  const payload = (await response.json().catch(() => null)) as StripeSessionLookup | null;
  if (!response.ok || !payload) {
    throw new Error(
      payload?.error?.message || `Stripe session lookup failed with HTTP ${response.status}`,
    );
  }
  return payload;
}

export async function reconcilePendingStripePayments(
  adminSupabase: ReturnType<typeof createAdminClient>,
  options: { limit?: number } = {},
): Promise<ReconciliationSummary> {
  const summary: ReconciliationSummary = {
    checked: 0,
    confirmed: 0,
    expired: 0,
    queuedForRetry: 0,
    movedToDlq: 0,
    errors: 0,
  };

  const stripeSecretKey = process.env.STRIPE_SECRET_KEY?.trim();
  if (!stripeSecretKey) {
    return summary;
  }

  const limit = Math.max(1, Math.min(options.limit ?? 20, 50));

  // 1. Drain any due retry jobs first
  const dueJobs = await claimDueIntegrationJobs(
    adminSupabase,
    "stripe_reconciliation",
    limit,
  );

  const handledSessionIds = new Set<string>();

  for (const job of dueJobs) {
    const payload = job.payload as { orderId?: string; sessionId?: string } | null;
    const orderId = typeof payload?.orderId === "string" ? payload.orderId : "";
    const sessionId = typeof payload?.sessionId === "string" ? payload.sessionId : "";

    if (!orderId || !sessionId) {
      await markIntegrationJobCompleted(adminSupabase, job.id);
      continue;
    }

    handledSessionIds.add(sessionId);
    summary.checked += 1;

    try {
      const session = await fetchStripeSessionStatus(sessionId, stripeSecretKey);
      const paymentIntentId =
        typeof session.payment_intent === "string"
          ? session.payment_intent
          : session.payment_intent?.id || null;

      if (session.payment_status === "paid") {
        const res = await markOrderPaidIdempotently(adminSupabase, {
          orderId,
          sessionId,
          paymentIntentId,
          source: "reconciliation",
        });
        if (res.transitioned) summary.confirmed += 1;
        await markIntegrationJobCompleted(adminSupabase, job.id);
      } else if (session.status === "expired") {
        await adminSupabase
          .from("payment_transactions")
          .update({
            status: "expired",
            reconciled_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq("provider_session_id", sessionId);
        summary.expired += 1;
        await markIntegrationJobCompleted(adminSupabase, job.id);
      } else {
        await markIntegrationJobCompleted(adminSupabase, job.id);
      }
    } catch (error) {
      summary.errors += 1;
      const errMsg = error instanceof Error ? error.message : "Reconciliation lookup failed";
      const result = await failIntegrationJobWithBackoffOrDlq(adminSupabase, job, errMsg);
      if (result.movedToDlq) summary.movedToDlq += 1;
      else summary.queuedForRetry += 1;
    }
  }

  // 2. Scan un-reconciled Stripe transactions linked to pending orders
  const { data: txRows, error: txError } = await adminSupabase
    .from("payment_transactions")
    .select("id, order_id, provider_session_id, status")
    .eq("provider", "stripe")
    .in("status", ["initiated", "pending", "requires_reconciliation"])
    .not("provider_session_id", "is", null)
    .order("created_at", { ascending: true })
    .limit(limit);

  if (txError) {
    if (!isMissingRelationError(txError)) {
      console.error("[PaymentReconcile] Query failed:", txError);
    }
    return summary;
  }

  for (const tx of txRows || []) {
    const sessionId = tx.provider_session_id;
    if (!sessionId || handledSessionIds.has(sessionId)) continue;

    summary.checked += 1;

    try {
      const session = await fetchStripeSessionStatus(sessionId, stripeSecretKey);
      const paymentIntentId =
        typeof session.payment_intent === "string"
          ? session.payment_intent
          : session.payment_intent?.id || null;

      if (session.payment_status === "paid") {
        const res = await markOrderPaidIdempotently(adminSupabase, {
          orderId: tx.order_id,
          sessionId,
          paymentIntentId,
          source: "reconciliation",
        });
        if (res.transitioned) summary.confirmed += 1;
      } else if (session.status === "expired") {
        await adminSupabase
          .from("payment_transactions")
          .update({
            status: "expired",
            reconciled_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq("id", tx.id);
        summary.expired += 1;
      } else {
        await adminSupabase
          .from("payment_transactions")
          .update({
            reconciled_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq("id", tx.id);
      }
    } catch (error) {
      summary.errors += 1;
      const errMsg = error instanceof Error ? error.message : "Reconciliation lookup failed";
      await adminSupabase
        .from("payment_transactions")
        .update({
          status: "requires_reconciliation",
          last_error: errMsg.slice(0, 300),
          updated_at: new Date().toISOString(),
        })
        .eq("id", tx.id);

      const enqueued = await enqueueIntegrationJob(adminSupabase, {
        jobType: "stripe_reconciliation",
        idempotencyKey: `stripe-reconcile:${sessionId}`,
        payload: { orderId: tx.order_id, sessionId },
        maxAttempts: 3,
      });
      if (enqueued.queued) summary.queuedForRetry += 1;
    }
  }

  return summary;
}
