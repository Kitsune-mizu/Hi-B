import type { createAdminClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/database-types";
import { isMissingRelationError } from "@/lib/helpers/inventory-ledger";

export type IntegrationJobType =
  | "stripe_reconciliation"
  | "stock_alert_dispatch"
  | "webhook_retry";

export interface IntegrationJobRow {
  id: string;
  job_type: string;
  idempotency_key: string;
  payload: Json;
  status: string;
  attempts: number;
  max_attempts: number;
  next_run_at: string;
  last_error: string | null;
  created_at: string;
}

export interface IntegrationDeadLetterRow {
  id: string;
  source_job_id: string | null;
  job_type: string;
  idempotency_key: string;
  payload: Json;
  attempts: number;
  last_error: string;
  resolved_at: string | null;
  created_at: string;
}

export function computeBackoffSeconds(attempts: number, baseSeconds = 30, maxSeconds = 3600): number {
  const safeAttempt = Math.max(0, Math.min(attempts, 12));
  return Math.min(baseSeconds * Math.pow(2, safeAttempt), maxSeconds);
}

export async function enqueueIntegrationJob(
  adminSupabase: ReturnType<typeof createAdminClient>,
  input: {
    jobType: IntegrationJobType;
    idempotencyKey: string;
    payload: Record<string, Json | undefined>;
    maxAttempts?: number;
  },
): Promise<{ queued: boolean; jobId?: string }> {
  try {
    const { data, error } = await adminSupabase
      .from("integration_jobs")
      .upsert(
        {
          job_type: input.jobType,
          idempotency_key: input.idempotencyKey,
          payload: input.payload as Json,
          status: "pending",
          max_attempts: Math.max(1, Math.min(input.maxAttempts ?? 3, 10)),
          next_run_at: new Date().toISOString(),
        },
        { onConflict: "idempotency_key", ignoreDuplicates: true },
      )
      .select("id")
      .maybeSingle();

    if (error) {
      if (!isMissingRelationError(error)) {
        console.error("[IntegrationQueue] Enqueue failed:", error);
      }
      return { queued: false };
    }

    return { queued: true, jobId: data?.id };
  } catch (err) {
    if (!isMissingRelationError(err)) {
      console.error("[IntegrationQueue] Unexpected enqueue error:", err);
    }
    return { queued: false };
  }
}

export async function claimDueIntegrationJobs(
  adminSupabase: ReturnType<typeof createAdminClient>,
  jobType: IntegrationJobType,
  limit = 10,
): Promise<IntegrationJobRow[]> {
  try {
    const nowIso = new Date().toISOString();
    const { data: candidates, error } = await adminSupabase
      .from("integration_jobs")
      .select("*")
      .eq("job_type", jobType)
      .eq("status", "pending")
      .lte("next_run_at", nowIso)
      .order("next_run_at", { ascending: true })
      .limit(limit);

    if (error || !candidates || candidates.length === 0) {
      return [];
    }

    const claimed: IntegrationJobRow[] = [];
    for (const job of candidates) {
      const { data: locked } = await adminSupabase
        .from("integration_jobs")
        .update({
          status: "processing",
          locked_at: nowIso,
          updated_at: nowIso,
        })
        .eq("id", job.id)
        .eq("status", "pending")
        .select("*")
        .maybeSingle();

      if (locked) {
        claimed.push(locked);
      }
    }

    return claimed;
  } catch {
    return [];
  }
}

export async function markIntegrationJobCompleted(
  adminSupabase: ReturnType<typeof createAdminClient>,
  jobId: string,
): Promise<void> {
  const nowIso = new Date().toISOString();
  await adminSupabase
    .from("integration_jobs")
    .update({
      status: "completed",
      completed_at: nowIso,
      locked_at: null,
      last_error: null,
      updated_at: nowIso,
    })
    .eq("id", jobId);
}

export async function failIntegrationJobWithBackoffOrDlq(
  adminSupabase: ReturnType<typeof createAdminClient>,
  job: Pick<
    IntegrationJobRow,
    "id" | "job_type" | "idempotency_key" | "payload" | "attempts" | "max_attempts"
  >,
  errorMessage: string,
): Promise<{ movedToDlq: boolean; nextRunAt: string | null }> {
  const nextAttempts = job.attempts + 1;
  const now = new Date();
  const nowIso = now.toISOString();
  const safeError = errorMessage.slice(0, 500) || "Integration job failed";

  if (nextAttempts >= job.max_attempts) {
    await adminSupabase
      .from("integration_jobs")
      .update({
        status: "dead_letter",
        attempts: nextAttempts,
        last_error: safeError,
        locked_at: null,
        updated_at: nowIso,
      })
      .eq("id", job.id);

    await adminSupabase.from("integration_dead_letter_queue").insert({
      source_job_id: job.id,
      job_type: job.job_type,
      idempotency_key: job.idempotency_key,
      payload: job.payload,
      attempts: nextAttempts,
      last_error: safeError,
    });

    return { movedToDlq: true, nextRunAt: null };
  }

  const backoffSec = computeBackoffSeconds(nextAttempts - 1);
  const nextRunAt = new Date(now.getTime() + backoffSec * 1000).toISOString();

  await adminSupabase
    .from("integration_jobs")
    .update({
      status: "pending",
      attempts: nextAttempts,
      next_run_at: nextRunAt,
      last_error: safeError,
      locked_at: null,
      updated_at: nowIso,
    })
    .eq("id", job.id);

  return { movedToDlq: false, nextRunAt };
}

export async function getIntegrationQueueSnapshot(
  adminSupabase: ReturnType<typeof createAdminClient>,
): Promise<{
  available: boolean;
  pendingCount: number;
  deadLetterCount: number;
  unresolvedDlq: IntegrationDeadLetterRow[];
}> {
  try {
    const [pendingRes, dlqRes] = await Promise.all([
      adminSupabase
        .from("integration_jobs")
        .select("id", { count: "exact", head: true })
        .in("status", ["pending", "processing"]),
      adminSupabase
        .from("integration_dead_letter_queue")
        .select("id, source_job_id, job_type, idempotency_key, payload, attempts, last_error, resolved_at, created_at")
        .is("resolved_at", null)
        .order("created_at", { ascending: false })
        .limit(10),
    ]);

    if (pendingRes.error && isMissingRelationError(pendingRes.error)) {
      return { available: false, pendingCount: 0, deadLetterCount: 0, unresolvedDlq: [] };
    }

    return {
      available: true,
      pendingCount: pendingRes.count || 0,
      deadLetterCount: dlqRes.data?.length || 0,
      unresolvedDlq: dlqRes.data || [],
    };
  } catch {
    return { available: false, pendingCount: 0, deadLetterCount: 0, unresolvedDlq: [] };
  }
}

export async function requeueDeadLetterItem(
  adminSupabase: ReturnType<typeof createAdminClient>,
  dlqId: string,
  adminUserId: string,
): Promise<{ ok: boolean; error?: string }> {
  const { data: dlqItem, error: fetchError } = await adminSupabase
    .from("integration_dead_letter_queue")
    .select("*")
    .eq("id", dlqId)
    .is("resolved_at", null)
    .maybeSingle();

  if (fetchError || !dlqItem) {
    return { ok: false, error: "Unresolved DLQ item not found" };
  }

  const nowIso = new Date().toISOString();

  if (dlqItem.source_job_id) {
    await adminSupabase
      .from("integration_jobs")
      .update({
        status: "pending",
        attempts: 0,
        next_run_at: nowIso,
        last_error: null,
        locked_at: null,
        updated_at: nowIso,
      })
      .eq("id", dlqItem.source_job_id);
  }

  await adminSupabase
    .from("integration_dead_letter_queue")
    .update({
      resolved_at: nowIso,
      resolved_by: adminUserId,
    })
    .eq("id", dlqId);

  return { ok: true };
}
