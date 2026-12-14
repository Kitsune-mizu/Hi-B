"use server";

import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { getAuthenticatedUserSession } from "@/lib/supabase/auth-session";
import { createAdminClient } from "@/lib/supabase/server";
import { getServerSupabaseConfig } from "@/lib/env/server";
import { USER_ROLES } from "@/lib/constants";
import {
  DELETE_CONFIRMATION_PHRASE,
  DELETE_FINAL_KEYWORD,
} from "@/lib/account/deletion-constants";
import {
  extractClientIpFromHeaders,
  extractSessionIdFromAccessToken,
  parseSessionDevice,
} from "@/lib/account/session-device";

const DELETE_GATE_COOKIE = "hibi_delete_account_gate";
const DELETE_GATE_TTL_SECONDS = 10 * 60;
const LOCKOUT_MINUTES = 30;
const MAX_DELETE_VERIFY_ATTEMPTS = 5;

const ACTIVE_ORDER_STATUSES = [
  "pending",
  "processing",
  "confirmed",
  "preparing",
  "shipped",
  "canceled_request",
] as const;

export interface CustomerNotificationPreferences {
  orderUpdates: boolean;
  restockAlerts: boolean;
  productDrops: boolean;
}

export type NotificationPreferenceKey = keyof CustomerNotificationPreferences;

export interface DeletionBlocker {
  type: "active_orders" | "saved_payments";
  count: number;
  title: string;
  description: string;
  actionHref: string;
  actionLabel: string;
}

export interface VerifyDeletionResult {
  success: boolean;
  error?: string;
  blockers?: DeletionBlocker[];
  lockedUntil?: string | null;
}

export interface ExecuteDeletionResult {
  success: boolean;
  error?: string;
}

function getSafeAdminClient() {
  try {
    return createAdminClient();
  } catch {
    return null;
  }
}

async function ensureCustomerSession() {
  const auth = await getAuthenticatedUserSession();
  if (!auth.ok || !auth.user.email) {
    return { ok: false as const, error: "Your session has expired. Please sign in again." };
  }

  const { data: profile, error } = await auth.supabase
    .from("users")
    .select("role")
    .eq("id", auth.user.id)
    .maybeSingle();

  if (error || !profile || profile.role !== USER_ROLES.CUSTOMER) {
    return {
      ok: false as const,
      error: "This setting is only available for customer accounts.",
    };
  }

  return {
    ok: true as const,
    supabase: auth.supabase,
    user: auth.user,
    email: auth.user.email,
  };
}

export async function recordCustomerSessionHeartbeat(): Promise<void> {
  try {
    const session = await ensureCustomerSession();
    if (!session.ok) return;

    const admin = getSafeAdminClient();
    if (!admin) return;

    const [{ data: sessionData }, headerStore] = await Promise.all([
      session.supabase.auth.getSession(),
      headers(),
    ]);

    const sessionId = extractSessionIdFromAccessToken(
      sessionData.session?.access_token,
    );
    const userAgent = headerStore.get("user-agent") || "";
    const ipAddress = extractClientIpFromHeaders(headerStore);
    const parsed = parseSessionDevice(userAgent);

    const { data: recentLogs } = await admin
      .from("auth_logs")
      .select("id, metadata, created_at")
      .eq("user_id", session.user.id)
      .eq("activity_type", "session_heartbeat")
      .order("created_at", { ascending: false })
      .limit(10);

    const fifteenMinutesAgo = Date.now() - 15 * 60_000;
    const alreadyFresh = (recentLogs || []).some((row) => {
      const meta = (row.metadata as Record<string, unknown> | null) || {};
      const rowSessionId =
        typeof meta.sessionId === "string" ? meta.sessionId : null;
      const rowLabel =
        typeof meta.deviceLabel === "string" ? meta.deviceLabel : null;
      const sameDevice = sessionId
        ? rowSessionId === sessionId
        : rowLabel === parsed.label;
      return sameDevice && Date.parse(row.created_at) > fifteenMinutesAgo;
    });

    if (alreadyFresh) return;

    await admin.from("auth_logs").insert({
      user_id: session.user.id,
      email: session.email,
      activity_type: "session_heartbeat",
      metadata: {
        sessionId,
        deviceLabel: parsed.label,
        deviceType: parsed.deviceType,
        os: parsed.os,
        userAgent,
        ipAddress,
      },
    });
  } catch {
    // Non-blocking session tracking
  }
}

export async function updateCustomerNotificationPreference(
  key: NotificationPreferenceKey,
  enabled: boolean,
): Promise<{ success: boolean; error?: string }> {
  const validKeys: NotificationPreferenceKey[] = [
    "orderUpdates",
    "restockAlerts",
    "productDrops",
  ];

  if (!validKeys.includes(key) || typeof enabled !== "boolean") {
    return { success: false, error: "Invalid notification preference." };
  }

  const session = await ensureCustomerSession();
  if (!session.ok) {
    return { success: false, error: session.error };
  }

  const columnPatchMap: Record<NotificationPreferenceKey, Record<string, boolean>> = {
    orderUpdates: {
      app_new_order: enabled,
      app_order_confirmed: enabled,
      app_order_preparing: enabled,
      app_order_shipped: enabled,
      app_order_delivered: enabled,
      push_orders: enabled,
    },
    restockAlerts: {
      app_low_stock: enabled,
      email_low_stock: enabled,
    },
    productDrops: {
      app_product_update: enabled,
      email_product_update: enabled,
    },
  };

  const { error } = await session.supabase
    .from("notification_settings")
    .upsert(
      { user_id: session.user.id, ...columnPatchMap[key] },
      { onConflict: "user_id" },
    );

  if (error) {
    return { success: false, error: "Failed to save notification preference." };
  }

  revalidatePath("/account/settings");
  return { success: true };
}

export async function signOutCurrentCustomerSession(): Promise<{
  success: boolean;
  error?: string;
}> {
  const session = await ensureCustomerSession();
  if (!session.ok) {
    return { success: false, error: session.error };
  }

  const [{ data: sessionData }, headerStore] = await Promise.all([
    session.supabase.auth.getSession(),
    headers(),
  ]);
  const sessionId = extractSessionIdFromAccessToken(
    sessionData.session?.access_token,
  );
  const parsed = parseSessionDevice(headerStore.get("user-agent") || "");

  const admin = getSafeAdminClient();
  if (admin) {
    await admin.from("auth_logs").insert({
      user_id: session.user.id,
      email: session.email,
      activity_type: "session_signed_out",
      metadata: {
        sessionId,
        deviceLabel: parsed.label,
      },
    });
  }

  const { error } = await session.supabase.auth.signOut();
  if (error) {
    return { success: false, error: "Could not sign out. Please try again." };
  }

  return { success: true };
}

export async function signOutOtherCustomerSessions(): Promise<{
  success: boolean;
  error?: string;
}> {
  const session = await ensureCustomerSession();
  if (!session.ok) {
    return { success: false, error: session.error };
  }

  const [{ data: sessionData }, headerStore] = await Promise.all([
    session.supabase.auth.getSession(),
    headers(),
  ]);
  const keepSessionId = extractSessionIdFromAccessToken(
    sessionData.session?.access_token,
  );
  const parsed = parseSessionDevice(headerStore.get("user-agent") || "");

  const { error } = await session.supabase.auth.signOut({ scope: "others" });
  if (error) {
    return { success: false, error: "Could not revoke other sessions. Please try again." };
  }

  const admin = getSafeAdminClient();
  if (admin) {
    await admin.from("auth_logs").insert({
      user_id: session.user.id,
      email: session.email,
      activity_type: "session_revoke_others",
      metadata: {
        scope: "others",
        keepSessionId,
        keepDeviceLabel: parsed.label,
      },
    });
  }

  revalidatePath("/account/settings");
  return { success: true };
}

function makeDeleteGateSignature(userId: string, expiresAt: number): string {
  const secret = getServerSupabaseConfig().serviceRoleKey;
  return createHmac("sha256", secret)
    .update(`delete-account:${userId}:${expiresAt}`)
    .digest("hex");
}

async function setDeleteGateCookie(userId: string): Promise<void> {
  const expiresAt = Date.now() + DELETE_GATE_TTL_SECONDS * 1000;
  const signature = makeDeleteGateSignature(userId, expiresAt);
  const cookieStore = await cookies();

  cookieStore.set(
    DELETE_GATE_COOKIE,
    [userId, String(expiresAt), signature].join("."),
    {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/auth/delete-account",
      maxAge: DELETE_GATE_TTL_SECONDS,
    },
  );
}

async function hasValidDeleteGateCookie(userId: string): Promise<boolean> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(DELETE_GATE_COOKIE)?.value;
  if (!raw) return false;

  const [cookieUserId, expiresRaw, signature] = raw.split(".");
  const expiresAt = Number(expiresRaw);

  if (
    cookieUserId !== userId ||
    !Number.isFinite(expiresAt) ||
    expiresAt <= Date.now() ||
    !signature
  ) {
    return false;
  }

  try {
    const expected = makeDeleteGateSignature(userId, expiresAt);
    const receivedBuf = Buffer.from(signature, "hex");
    const expectedBuf = Buffer.from(expected, "hex");
    return (
      receivedBuf.length === expectedBuf.length &&
      timingSafeEqual(receivedBuf, expectedBuf)
    );
  } catch {
    return false;
  }
}

async function clearDeleteGateCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(DELETE_GATE_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/auth/delete-account",
    maxAge: 0,
  });
}

type DeleteRateState = {
  ok: boolean;
  lockedUntil: string | null;
};

async function recordDeleteVerificationAttempt(
  userId: string,
  email: string,
  outcome: "check" | "failed" | "success",
): Promise<{
  ok: boolean;
  status?: string;
  lockedUntil?: string | null;
}> {
  const admin = getSafeAdminClient();
  if (!admin) return { ok: false };

  const { data, error } = await admin.rpc("record_auth_security_attempt", {
    p_user_id: userId,
    p_email: email,
    p_scope: "account_delete_verify",
    p_outcome: outcome,
    p_max_attempts: MAX_DELETE_VERIFY_ATTEMPTS,
    p_lockout_minutes: LOCKOUT_MINUTES,
  });

  if (error || !data || typeof data !== "object") return { ok: false };
  const result = data as { status?: string; lockedUntil?: string | null };
  if (!result.status) return { ok: false };

  return {
    ok: true,
    status: result.status,
    lockedUntil: result.lockedUntil ?? null,
  };
}

async function checkDeleteRateLock(
  userId: string,
  email: string,
): Promise<DeleteRateState> {
  const result = await recordDeleteVerificationAttempt(userId, email, "check");
  if (!result.ok) return { ok: false, lockedUntil: null };
  return { ok: true, lockedUntil: result.status === "locked" ? result.lockedUntil ?? null : null };
}

async function findAccountDeletionBlockers(userId: string): Promise<{
  ok: boolean;
  blockers: DeletionBlocker[];
}> {
  const admin = getSafeAdminClient();
  if (!admin) {
    return { ok: false, blockers: [] };
  }

  const [ordersRes, paymentsRes] = await Promise.all([
    admin
      .from("orders")
      .select("id, order_number, status", { count: "exact" })
      .eq("user_id", userId)
      .in("status", [...ACTIVE_ORDER_STATUSES])
      .order("created_at", { ascending: false })
      .limit(3),
    admin
      .from("payment_methods")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("is_active", true),
  ]);

  if (ordersRes.error || paymentsRes.error) {
    return { ok: false, blockers: [] };
  }

  const blockers: DeletionBlocker[] = [];
  const activeOrdersCount = ordersRes.count ?? (ordersRes.data?.length || 0);

  if (activeOrdersCount > 0) {
    const sampleNumbers = (ordersRes.data || [])
      .map((order) => `#${order.order_number}`)
      .join(", ");

    blockers.push({
      type: "active_orders",
      count: activeOrdersCount,
      title: `${activeOrdersCount} Active or Unpaid Order${activeOrdersCount > 1 ? "s" : ""}`,
      description: sampleNumbers
        ? `Orders (${sampleNumbers}) are still pending payment, in transit, or under cancellation review. Complete or cancel them before deleting your account.`
        : "You still have orders awaiting payment, processing, or delivery.",
      actionHref: "/account/orders",
      actionLabel: "View Orders",
    });
  }

  const activePaymentsCount = paymentsRes.count ?? 0;
  if (activePaymentsCount > 0) {
    blockers.push({
      type: "saved_payments",
      count: activePaymentsCount,
      title: `${activePaymentsCount} Saved Payment Method${activePaymentsCount > 1 ? "s" : ""}`,
      description:
        "Remove all saved cards or payment methods linked to your account before requesting permanent deletion.",
      actionHref: "/account/payment-methods",
      actionLabel: "Manage Payments",
    });
  }

  return { ok: true, blockers };
}

export async function verifyAccountDeletionEligibility(
  email: string,
  password: string,
): Promise<VerifyDeletionResult> {
  const normalizedInputEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
  if (!normalizedInputEmail || typeof password !== "string" || !password) {
    return {
      success: false,
      error: "Please enter both your email address and password.",
    };
  }

  const session = await ensureCustomerSession();
  if (!session.ok) {
    return { success: false, error: session.error };
  }

  const admin = getSafeAdminClient();
  if (!admin) {
    return {
      success: false,
      error: "Account security service is temporarily unavailable. Please try again.",
    };
  }

  const rateState = await checkDeleteRateLock(session.user.id, session.email);
  if (!rateState.ok) {
    return {
      success: false,
      error: "Unable to check the account deletion security lock. Please try again.",
    };
  }
  if (rateState.lockedUntil) {
    return {
      success: false,
      lockedUntil: rateState.lockedUntil,
      error: "Too many failed verification attempts. Please try again later.",
    };
  }

  if (normalizedInputEmail !== session.email.trim().toLowerCase()) {
    const attempt = await recordDeleteVerificationAttempt(
      session.user.id,
      session.email,
      "failed",
    );
    if (!attempt.ok) {
      return { success: false, error: "Unable to record the security attempt. Please try again." };
    }
    if (attempt.status === "locked") {
      return {
        success: false,
        lockedUntil: attempt.lockedUntil,
        error: "Too many failed verification attempts. Please try again later.",
      };
    }
    return {
      success: false,
      error: "The email address does not match your signed-in account.",
    };
  }

  const config = getServerSupabaseConfig();
  const ephemeralClient = createSupabaseClient(config.url, config.anonKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  const { data: verifyData, error: verifyError } =
    await ephemeralClient.auth.signInWithPassword({
      email: session.email,
      password,
    });

  if (verifyError || !verifyData.user || verifyData.user.id !== session.user.id) {
    const attempt = await recordDeleteVerificationAttempt(
      session.user.id,
      session.email,
      "failed",
    );
    if (!attempt.ok) {
      return { success: false, error: "Unable to record the security attempt. Please try again." };
    }
    if (attempt.status === "locked") {
      return {
        success: false,
        lockedUntil: attempt.lockedUntil,
        error: "Too many failed verification attempts. Please try again later.",
      };
    }
    return {
      success: false,
      error: "Invalid password. Please check your credentials and try again.",
    };
  }

  const successAttempt = await recordDeleteVerificationAttempt(
    session.user.id,
    session.email,
    "success",
  );
  if (!successAttempt.ok || successAttempt.status !== "success") {
    return {
      success: false,
      lockedUntil: successAttempt.lockedUntil,
      error: successAttempt.status === "locked"
        ? "Too many failed verification attempts. Please try again later."
        : "Account security service is temporarily unavailable. Please try again.",
    };
  }

  const eligibility = await findAccountDeletionBlockers(session.user.id);
  if (!eligibility.ok) {
    return {
      success: false,
      error: "Unable to verify active orders and payment records right now. Please try again.",
    };
  }

  if (eligibility.blockers.length > 0) {
    await clearDeleteGateCookie();
    return {
      success: false,
      error: "Account deletion is blocked due to active orders or linked payment records.",
      blockers: eligibility.blockers,
    };
  }

  await setDeleteGateCookie(session.user.id);
  return { success: true };
}

export async function executeCustomerAccountDeletion(
  phraseInput: string,
  finalConfirmInput: string,
): Promise<ExecuteDeletionResult> {
  if (
    typeof phraseInput !== "string" ||
    phraseInput.trim() !== DELETE_CONFIRMATION_PHRASE
  ) {
    return {
      success: false,
      error: "Confirmation phrase does not match.",
    };
  }

  if (
    typeof finalConfirmInput !== "string" ||
    finalConfirmInput.trim().toUpperCase() !== DELETE_FINAL_KEYWORD
  ) {
    return {
      success: false,
      error: `Type ${DELETE_FINAL_KEYWORD} to finalize account deletion.`,
    };
  }

  const session = await ensureCustomerSession();
  if (!session.ok) {
    return { success: false, error: session.error };
  }

  const gateValid = await hasValidDeleteGateCookie(session.user.id);
  if (!gateValid) {
    return {
      success: false,
      error: "Verification session expired. Please verify your email and password again.",
    };
  }

  const eligibility = await findAccountDeletionBlockers(session.user.id);
  if (!eligibility.ok || eligibility.blockers.length > 0) {
    await clearDeleteGateCookie();
    return {
      success: false,
      error:
        "Cannot delete account while you still have active orders or saved payment methods.",
    };
  }

  const admin = getSafeAdminClient();
  if (!admin) {
    return {
      success: false,
      error: "Account deletion service is temporarily unavailable.",
    };
  }

  const normalizedEmail = session.email.trim().toLowerCase();
  const requestedAt = new Date().toISOString();
  const { data: deletionAudit, error: auditInsertError } = await admin
    .from("customer_account_deletion_audit")
    .insert({
      deleted_user_id: session.user.id,
      email: session.email,
      normalized_email: normalizedEmail,
      status: "pending",
      initiated_by: "customer_self_service",
      requested_at: requestedAt,
      deleted_at: null,
      failure_code: null,
    })
    .select("id")
    .maybeSingle();

  if (auditInsertError || !deletionAudit?.id) {
    console.error(
      "[deleteAccount] Failed to create deletion audit:",
      auditInsertError?.code || "missing_audit_record",
    );
    return {
      success: false,
      error: "Unable to reserve your email for account deletion. Please try again.",
    };
  }

  const { error: deleteError } = await admin.auth.admin.deleteUser(
    session.user.id,
  );

  if (deleteError) {
    const { error: failedAuditError } = await admin
      .from("customer_account_deletion_audit")
      .update({
        status: "failed",
        failure_code: "auth_delete_failed",
      })
      .eq("id", deletionAudit.id);

    if (failedAuditError) {
      console.error(
        "[deleteAccount] Failed to mark deletion audit failed:",
        failedAuditError.code,
      );
    }

    console.error("[deleteAccount] Failed to delete customer user:", deleteError.code);
    return {
      success: false,
      error: "Failed to delete your account. Please contact support if this persists.",
    };
  }

  const { error: completedAuditError } = await admin
    .from("customer_account_deletion_audit")
    .update({
      status: "completed",
      deleted_at: new Date().toISOString(),
      failure_code: null,
    })
    .eq("id", deletionAudit.id);

  if (completedAuditError) {
    console.error(
      "[deleteAccount] Failed to complete deletion audit:",
      completedAuditError.code,
    );
  }

  const { error: authLogError } = await admin.from("auth_logs").insert({
    user_id: null,
    email: session.email,
    activity_type: "customer_account_deleted",
    metadata: {
      initiatedBy: "customer_self_service",
      deletedUserId: session.user.id,
    },
  });

  if (authLogError) {
    console.error(
      "[deleteAccount] Failed to write deletion history:",
      authLogError.code,
    );
  }

  await clearDeleteGateCookie();
  await session.supabase.auth.signOut();

  return { success: true };
}