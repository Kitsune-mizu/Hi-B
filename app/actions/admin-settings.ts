"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { getAuthenticatedUserSession } from "@/lib/supabase/auth-session";
import { getAdminDeviceLinkRequired } from "@/lib/account/admin-account-mode";
import { getTrustedUserRole } from "@/lib/supabase/user-role";
import { createAdminClient } from "@/lib/supabase/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { getServerSupabaseConfig } from "@/lib/env/server";
import {
  clearAdminDeviceCookie,
  consumeAdminDevicePasskeyIntent,
  getAdminDeviceBinding,
  restoreAdminDeviceBindingAfterPasskey,
  unlinkCurrentAdminDevice,
  verifyAdminDeviceBinding,
  type AdminDeviceBindingStatus,
} from "@/lib/account/admin-device-binding";
import {
  enrichUserAgentWithClientHints,
  extractClientIpFromHeaders,
  extractSessionIdFromAccessToken,
  parseSessionDevice,
  type SessionDeviceType,
} from "@/lib/account/session-device";

export interface AdminSessionRecord {
  id: string;
  slotNumber: number;
  sessionId: string | null;
  userId: string;
  adminName: string;
  adminEmail: string;
  deviceLabel: string;
  deviceType: SessionDeviceType;
  browser: string;
  os: string;
  ipAddress: string;
  signedInAt: string;
  lastActiveAt: string;
  isCurrent: boolean;
  isOwnAccount: boolean;
}

export interface AdminLoginAuditEntry {
  id: string;
  userId: string;
  adminName: string;
  adminEmail: string;
  deviceLabel: string;
  deviceType: SessionDeviceType;
  os: string;
  ipAddress: string;
  createdAt: string;
  isOwnAccount: boolean;
}

export interface AdminSettingsTelemetry {
  currentAdmin: {
    id: string;
    name: string;
    email: string;
    slotNumber: number;
    lastSignInAt: string | null;
    lastSignInDevice: string;
  };
  sessions: AdminSessionRecord[];
  loginHistory: AdminLoginAuditEntry[];
  serverTime: string;
}

export type AdminSettingsPageData =
  | {
      mode: "linked";
      deviceBinding: AdminDeviceBindingStatus;
      telemetry: AdminSettingsTelemetry;
    }
  | { mode: "sessions"; telemetry: AdminSettingsTelemetry };

function formatNetworkIp(rawIp: string | null | undefined): string {
  const cleaned = typeof rawIp === "string" ? rawIp.trim() : "";
  if (!cleaned || cleaned.toLowerCase() === "unknown") {
    return "IP NOT RECORDED";
  }
  if (
    cleaned === "::1" ||
    cleaned === "127.0.0.1" ||
    cleaned === "::ffff:127.0.0.1"
  ) {
    return "127.0.0.1 (LOCALHOST)";
  }
  return cleaned.replace(/^::ffff:/i, "");
}

function getSafeAdminClient() {
  try {
    return createAdminClient();
  } catch {
    return null;
  }
}

async function ensureAdminSession(mode: "any" | "linked" | "sessions" = "any") {
  const auth = await getAuthenticatedUserSession();
  if (!auth.ok || !auth.user.email) {
    return {
      ok: false as const,
      error: "Admin session expired. Please sign in again.",
    };
  }

  const role = await getTrustedUserRole(auth.supabase, auth.user.id).catch(() => null);
  if (role !== "admin") {
    return { ok: false as const, error: "Access denied. Administrator privileges are required." };
  }

  let deviceLinkRequired: boolean;
  try {
    deviceLinkRequired = await getAdminDeviceLinkRequired(
      auth.supabase,
      auth.user.id,
    );
  } catch {
    return { ok: false as const, error: "Unable to verify administrator account mode. Please sign in again." };
  }

  if (mode === "linked" && !deviceLinkRequired) {
    return { ok: false as const, error: "Device unlink is only available for linked administrator accounts." };
  }
  if (mode === "sessions" && deviceLinkRequired) {
    return { ok: false as const, error: "Session management is disabled for linked administrator accounts." };
  }

  let deviceBinding: AdminDeviceBindingStatus | null = null;
  if (deviceLinkRequired) {
    const admin = getSafeAdminClient();
    if (!admin) {
      return {
        ok: false as const,
        error: "Security service is unavailable.",
      };
    }

    const verification = await verifyAdminDeviceBinding(
      admin,
      auth.supabase,
      auth.user.id,
      true,
    ).catch(() => ({ ok: false as const }));

    if (!verification.ok) {
      await auth.supabase.auth.signOut({ scope: "local" });
      return {
        ok: false as const,
        error: "This admin session is not using the linked device. Please sign in again on the linked device.",
      };
    }
    deviceBinding = verification.status;
  }

  const admin = getSafeAdminClient();
  if (!admin) {
    return {
      ok: false as const,
      error: "Security service is unavailable.",
    };
  }

  return {
    ok: true as const,
    supabase: auth.supabase,
    admin,
    user: auth.user,
    email: auth.user.email,
    deviceLinkRequired,
    deviceBinding,
  };
}

export async function recordAdminSessionHeartbeat(): Promise<void> {
  try {
    const session = await ensureAdminSession("sessions");
    if (!session.ok) return;

    const admin = getSafeAdminClient();
    if (!admin) return;

    const [{ data: sessionData }, { data: profile }, headerStore] =
      await Promise.all([
        session.supabase.auth.getSession(),
        admin
          .from("users")
          .select("name")
          .eq("id", session.user.id)
          .maybeSingle(),
        headers(),
      ]);

    const sessionId = extractSessionIdFromAccessToken(
      sessionData.session?.access_token,
    );
    const userAgent = enrichUserAgentWithClientHints(headerStore.get("user-agent") || "", headerStore);
    const ipAddress = extractClientIpFromHeaders(headerStore);
    const parsed = parseSessionDevice(userAgent);
    const adminName =
      (typeof profile?.name === "string" && profile.name.trim()) ||
      (typeof session.user.user_metadata?.name === "string" &&
        session.user.user_metadata.name.trim()) ||
      session.email.split("@")[0];

    const { data: recentLogs } = await admin
      .from("auth_logs")
      .select("id, metadata, created_at")
      .eq("user_id", session.user.id)
      .eq("activity_type", "session_heartbeat")
      .order("created_at", { ascending: false })
      .limit(12);

    const tenMinutesAgo = Date.now() - 10 * 60_000;
    const alreadyFresh = (recentLogs || []).some((row) => {
      const meta = (row.metadata as Record<string, unknown> | null) || {};
      const rowSessionId =
        typeof meta.sessionId === "string" ? meta.sessionId : null;
      const rowLabel =
        typeof meta.deviceLabel === "string" ? meta.deviceLabel : null;
      const sameDevice = sessionId
        ? rowSessionId === sessionId
        : rowLabel === parsed.label;
      return sameDevice && Date.parse(row.created_at) > tenMinutesAgo;
    });

    if (alreadyFresh) return;

    await admin.from("auth_logs").insert({
      user_id: session.user.id,
      email: session.email,
      activity_type: "session_heartbeat",
      metadata: {
        role: "admin",
        adminName,
        sessionId,
        deviceLabel: parsed.label,
        deviceType: parsed.deviceType,
        browser: parsed.browser,
        os: parsed.os,
        userAgent,
        ipAddress,
        signedInAt: session.user.last_sign_in_at || new Date().toISOString(),
      },
    });
  } catch {
    // Non-blocking telemetry
  }
}

export async function getAdminSettingsTelemetry(): Promise<{
  success: boolean;
  data?: AdminSettingsTelemetry;
  error?: string;
}> {
  const session = await ensureAdminSession("sessions");
  if (!session.ok) return { success: false, error: session.error };
  return buildAdminSettingsTelemetry(session, {
    includeSessionManagement: true,
    includeAdministratorDetails: false,
  });
}

type AdminSettingsSession = Extract<
  Awaited<ReturnType<typeof ensureAdminSession>>,
  { ok: true }
>;

async function buildAdminSettingsTelemetry(
  session: AdminSettingsSession,
  options: {
    includeSessionManagement?: boolean;
    includeAdministratorDetails?: boolean;
  } = {},
): Promise<{ success: boolean; data?: AdminSettingsTelemetry; error?: string }> {
  const includeSessionManagement = options.includeSessionManagement ?? true;
  const includeAdministratorDetails = options.includeAdministratorDetails ?? false;
  const admin = session.admin;
  if (!admin) {
    return {
      success: false,
      error: "Security telemetry service is currently unavailable.",
    };
  }

  const adminUsersQuery = includeAdministratorDetails
    ? admin.from("users").select("id, name, email, role").eq("role", "admin")
    : admin.from("users").select("id, name, email, role").eq("id", session.user.id).limit(1);

  const [{ data: sessionData }, headerStore, { data: adminUsers }] =
    await Promise.all([
      session.supabase.auth.getSession(),
      headers(),
      adminUsersQuery,
    ]);

  const currentSessionId = extractSessionIdFromAccessToken(
    sessionData.session?.access_token,
  );
  const currentUserAgent = enrichUserAgentWithClientHints(headerStore.get("user-agent") || "", headerStore);
  const currentParsed = parseSessionDevice(currentUserAgent);
  const currentIp = formatNetworkIp(extractClientIpFromHeaders(headerStore));
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  const adminMap = new Map<string, { name: string; email: string }>();
  (adminUsers || []).forEach((u: any) => {
    adminMap.set(u.id, {
      name:
        (typeof u.name === "string" && u.name.trim()) ||
        (typeof u.email === "string" ? u.email.split("@")[0] : "Administrator"),
      email: typeof u.email === "string" ? u.email : "",
    });
  });

  const currentAdminInfo = adminMap.get(session.user.id) || {
    name:
      (typeof session.user.user_metadata?.name === "string" &&
        session.user.user_metadata.name.trim()) ||
      session.email.split("@")[0],
    email: session.email,
  };

  const adminIds = includeAdministratorDetails
    ? Array.from(new Set([session.user.id, ...adminMap.keys()]))
    : [session.user.id];

  const loginHistoryQuery = includeAdministratorDetails
    ? admin
        .from("login_history")
        .select("*")
        .in("user_id", adminIds)
        .order("created_at", { ascending: false })
        .limit(20)
    : null;

  const [loginHistoryRes] = await Promise.all([loginHistoryQuery]);
  const loginRows = (loginHistoryRes?.data || []) as Record<string, unknown>[];

  type AuthSessionTelemetryRow = {
    session_id: string;
    created_at: string;
    last_active_at: string;
    user_agent: string | null;
    ip_address: string | null;
  };

  let authSessionRows: AuthSessionTelemetryRow[] = [];
  if (includeSessionManagement) {
    if (!currentSessionId) {
      return {
        success: false,
        error: "The current administrator session could not be identified.",
      };
    }

    const { data, error } = await admin.rpc(
      "get_admin_auth_session_telemetry",
      { p_user_id: session.user.id },
    );
    if (error) {
      console.error("[ADMIN_SESSION_TELEMETRY_ERROR]", error);
      return {
        success: false,
        error: "Unable to load active administrator sessions.",
      };
    }

    authSessionRows = (data || []) as AuthSessionTelemetryRow[];
    if (!authSessionRows.some((row) => row.session_id === currentSessionId)) {
      return {
        success: false,
        error: "The current administrator session is no longer active.",
      };
    }
  }

  const rawSessionsMap = new Map<string, Omit<AdminSessionRecord, "slotNumber">>();

  for (const row of authSessionRows) {
    const isCurrent = row.session_id === currentSessionId;
    const userAgent =
      typeof row.user_agent === "string" && row.user_agent.trim()
        ? row.user_agent
        : isCurrent
          ? currentUserAgent
          : "";
    const parsed = parseSessionDevice(
      isCurrent
        ? enrichUserAgentWithClientHints(userAgent, headerStore)
        : userAgent,
      isCurrent ? headerStore : undefined,
    );

    rawSessionsMap.set(row.session_id, {
      id: row.session_id,
      sessionId: row.session_id,
      userId: session.user.id,
      adminName: currentAdminInfo.name,
      adminEmail: currentAdminInfo.email,
      deviceLabel: parsed.label,
      deviceType: parsed.deviceType,
      browser: parsed.browser,
      os: parsed.os,
      ipAddress: formatNetworkIp(
        row.ip_address || (isCurrent ? currentIp : null),
      ),
      signedInAt: row.created_at,
      lastActiveAt: row.last_active_at || row.created_at,
      isCurrent,
      isOwnAccount: true,
    });
  }

  const chronologicallySorted = Array.from(rawSessionsMap.values()).sort((a, b) => {
    const timeA = Date.parse(a.signedInAt) || 0;
    const timeB = Date.parse(b.signedInAt) || 0;
    if (timeA !== timeB) return timeA - timeB;
    return a.id.localeCompare(b.id);
  });

  const sessions: AdminSessionRecord[] = chronologicallySorted.map((item, index) => ({
    ...item,
    slotNumber: index + 1,
  }));

  const currentSessionRecord =
    sessions.find((s) => s.isCurrent) || sessions[0];
  const currentSlotNumber = currentSessionRecord?.slotNumber ?? 1;

  const loginHistory: AdminLoginAuditEntry[] = loginRows.map((row, idx) => {
    const uid = typeof row.user_id === "string" ? row.user_id : session.user.id;
    const rowCreatedAt =
      typeof row.created_at === "string" ? row.created_at : nowIso;
    const rowTime = Date.parse(rowCreatedAt);

    let rawUa = typeof row.user_agent === "string" ? row.user_agent.trim() : "";
    let rawIp = typeof row.ip_address === "string" ? row.ip_address.trim() : "";

    const parsed = rawUa
      ? parseSessionDevice(rawUa)
      : {
          label: "Desktop Browser",
          deviceType: "desktop" as SessionDeviceType,
          browser: "Browser",
          os: "Unknown OS",
        };
    const owner = adminMap.get(uid) || {
      name: "Administrator",
      email: "",
    };

    return {
      id: typeof row.id === "string" ? row.id : `audit-${idx}`,
      userId: uid,
      adminName: owner.name,
      adminEmail: owner.email,
      deviceLabel: parsed.label,
      deviceType: parsed.deviceType,
      os: parsed.os,
      ipAddress: formatNetworkIp(rawIp || null),
      createdAt: rowCreatedAt,
      isOwnAccount: uid === session.user.id,
    };
  });

  const ownLatestLogin = loginHistory.find((item) => item.isOwnAccount);

  return {
    success: true,
    data: {
      currentAdmin: {
        id: session.user.id,
        name: currentAdminInfo.name,
        email: currentAdminInfo.email,
        slotNumber: currentSlotNumber,
        lastSignInAt: session.user.last_sign_in_at || null,
        lastSignInDevice: ownLatestLogin?.deviceLabel || currentParsed.label,
      },
      sessions,
      loginHistory,
      serverTime: nowIso,
    },
  };
}
 
export async function getAdminSettingsPageData(): Promise<{
  success: boolean;
  data?: AdminSettingsPageData;
  error?: string;
}> {
  const session = await ensureAdminSession("any");
  if (!session.ok) return { success: false, error: session.error };

  if (session.deviceLinkRequired && !session.deviceBinding) {
    return { success: false, error: "The linked device could not be verified." };
  }

  // Linked administrators still receive account/security information and login
  // history. Only the active-session dashboard and its heartbeat telemetry are
  // omitted for this mode.
  const telemetry = await buildAdminSettingsTelemetry(session, {
    includeSessionManagement: !session.deviceLinkRequired,
    includeAdministratorDetails: session.deviceLinkRequired,
  });
  if (!telemetry.success || !telemetry.data) {
    return { success: false, error: telemetry.error || "Admin settings data is unavailable." };
  }

  if (session.deviceLinkRequired && session.deviceBinding) {
    return {
      success: true,
      data: {
        mode: "linked",
        deviceBinding: session.deviceBinding,
        telemetry: telemetry.data,
      },
    };
  }

  return {
    success: true,
    data: { mode: "sessions", telemetry: telemetry.data },
  };
}

export async function revokeAdminOtherSessions(): Promise<{
  success: boolean;
  error?: string;
}> {
  const session = await ensureAdminSession("sessions");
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
    return {
      success: false,
      error: "Failed to sign out other device sessions. Please try again.",
    };
  }

  const admin = getSafeAdminClient();
  if (admin) {
    await admin.from("auth_logs").insert({
      user_id: session.user.id,
      email: session.email,
      activity_type: "session_revoke_others",
      metadata: {
        role: "admin",
        scope: "others",
        keepSessionId,
        keepDeviceLabel: parsed.label,
      },
    });
  }

  revalidatePath("/admin/settings");
  revalidatePath("/admin", "layout");
  return { success: true };
}

export async function revokeSingleAdminSession(
  targetSessionId: string | null,
  targetUserId: string,
  targetDeviceLabel: string,
): Promise<{
  success: boolean;
  error?: string;
}> {
  const session = await ensureAdminSession("sessions");
  if (!session.ok) {
    return { success: false, error: session.error };
  }

  if (targetUserId !== session.user.id) {
    return {
      success: false,
      error: "Operators can only revoke sessions from their own account.",
    };
  }

  if (
    !targetSessionId ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(targetSessionId)
  ) {
    return {
      success: false,
      error: "This session cannot be revoked because its session ID is unavailable. Refresh the session list and try again.",
    };
  }

  const [{ data: sessionData }, headerStore] = await Promise.all([
    session.supabase.auth.getSession(),
    headers(),
  ]);
  const currentSessionId = extractSessionIdFromAccessToken(
    sessionData.session?.access_token,
  );

  if (!currentSessionId || targetSessionId === currentSessionId) {
    return {
      success: false,
      error: "You cannot revoke the session currently in use.",
    };
  }

  const admin = getSafeAdminClient();
  if (!admin) {
    return { success: false, error: "Security service is unavailable." };
  }

  const parsed = parseSessionDevice(
    enrichUserAgentWithClientHints(headerStore.get("user-agent") || "", headerStore),
    headerStore,
  );
  const { data: revoked, error: revokeError } = await admin.rpc(
    "revoke_admin_auth_session",
    {
      p_user_id: session.user.id,
      p_session_id: targetSessionId,
      p_current_session_id: currentSessionId,
      p_revoked_by: session.user.id,
      p_device_label: targetDeviceLabel || parsed.label,
    },
  );

  if (revokeError) {
    console.error("[ADMIN_SESSION_REVOKE_ERROR]", revokeError);
    return { success: false, error: "Failed to revoke this admin session." };
  }

  if (revoked !== true) {
    return {
      success: false,
      error: "This session is no longer active. Refresh the session list.",
    };
  }

  revalidatePath("/admin/settings");
  revalidatePath("/admin", "layout");
  return { success: true };
}

export async function signOutCurrentAdminSession(): Promise<{
  success: boolean;
  error?: string;
}> {
  const session = await ensureAdminSession("sessions");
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
        role: "admin",
        sessionId,
        deviceLabel: parsed.label,
      },
    });
  }

  const { error } = await session.supabase.auth.signOut();
  if (error) {
    return { success: false, error: "Failed to sign out of current session." };
  }

  revalidatePath("/admin", "layout");
  return { success: true };
}


export async function signOutLinkedAdminSession(): Promise<{
  success: boolean;
  error?: string;
}> {
  const session = await ensureAdminSession("linked");
  if (!session.ok) return { success: false, error: session.error };

  const [{ data: sessionData }, headerStore] = await Promise.all([
    session.supabase.auth.getSession(),
    headers(),
  ]);
  const sessionId = extractSessionIdFromAccessToken(
    sessionData.session?.access_token,
  );
  const parsed = parseSessionDevice(headerStore.get("user-agent") || "");

  await session.admin.from("auth_logs").insert({
    user_id: session.user.id,
    email: session.email,
    activity_type: "session_signed_out",
    metadata: {
      role: "admin",
      sessionId,
      deviceLabel: parsed.label,
      reason: "linked_admin_manual_signout",
    },
  });

  const { error } = await session.supabase.auth.signOut({ scope: "local" });
  if (error) {
    return { success: false, error: "Failed to sign out of this linked device." };
  }

  // Intentionally preserve admin_device_links and the HttpOnly device cookie (fast-path).
  // The device passkey remains available to re-verify the same device in another browser.
  revalidatePath("/admin", "layout");
  return { success: true };
}


export async function registerAdminDevicePasskey(
  credentialId: string,
  passkeyRecordId: string,
): Promise<{ success: boolean; error?: string }> {
  const session = await ensureAdminSession("linked");
  if (!session.ok) return { success: false, error: session.error };

  if (
    typeof credentialId !== "string" ||
    !/^[A-Za-z0-9_-]{20,512}$/.test(credentialId) ||
    typeof passkeyRecordId !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(passkeyRecordId)
  ) {
    return { success: false, error: "The device security credential is invalid." };
  }

  const binding = await getAdminDeviceBinding(
    session.admin,
    session.supabase,
    session.user.id,
  );
  if (!binding) {
    return { success: false, error: "The current linked device could not be verified." };
  }

  const { data: deviceBoundPasskey, error: passkeyValidationError } = await session.admin.rpc(
    "is_admin_device_bound_passkey",
    {
      p_user_id: session.user.id,
      p_credential_id: credentialId,
    },
  );
  if (passkeyValidationError || deviceBoundPasskey !== true) {
    console.error("[ADMIN_DEVICE_PASSKEY] Rejected credential that is not confirmed device-bound:", passkeyValidationError);
    return {
      success: false,
      error: "Supabase Auth did not confirm that this is a single-device platform passkey. Synced or cross-device credentials are not accepted.",
    };
  }

  if (binding.passkeyRegistered) {
    return { success: false, error: "A device passkey is already registered. Unlink and relink only when replacing the trusted device." };
  }

  const { data, error } = await session.admin
    .from("admin_device_links")
    .update({
      passkey_credential_id: credentialId,
      passkey_record_id: passkeyRecordId,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", session.user.id)
    .eq("token_hash", binding.tokenHash)
    .eq("session_id", binding.sessionId)
    .is("passkey_credential_id", null)
    .is("passkey_record_id", null)
    .select("user_id")
    .maybeSingle();

  if (error || !data) {
    console.error("[ADMIN_DEVICE_PASSKEY] Failed to save device credential:", error);
    return { success: false, error: "The device security key could not be saved. Please try again." };
  }

  await session.admin.from("auth_logs").insert({
    user_id: session.user.id,
    email: session.email,
    activity_type: "admin_device_passkey_registered",
    metadata: {
      role: "admin",
      deviceLabel: binding.deviceLabel,
      os: binding.os,
      browser: binding.browser,
    },
  });

  revalidatePath("/admin/settings");
  return { success: true };
}

export async function completeAdminDevicePasskeyLogin(
  credentialId: string,
): Promise<{ success: boolean; error?: string }> {
  if (typeof credentialId !== "string" || !/^[A-Za-z0-9_-]{20,512}$/.test(credentialId)) {
    return { success: false, error: "The platform device credential is invalid." };
  }

  const auth = await getAuthenticatedUserSession();
  if (!auth.ok || !auth.user.email) {
    return { success: false, error: "The administrator sign-in session expired. Please sign in again." };
  }

  // This signed, short-lived HttpOnly intent ties the WebAuthn login to the
  // account whose password was just checked, preventing account switching.
  const validIntent = await consumeAdminDevicePasskeyIntent(auth.user.id);
  if (!validIntent) {
    await auth.supabase.auth.signOut({ scope: "local" }).catch(() => null);
    return { success: false, error: "The device verification request expired or belongs to another account. Please sign in again." };
  }

  const role = await getTrustedUserRole(auth.supabase, auth.user.id).catch(() => null);
  const linkedMode = await getAdminDeviceLinkRequired(auth.supabase, auth.user.id).catch(() => false);
  if (role !== "admin" || linkedMode !== true) {
    await auth.supabase.auth.signOut({ scope: "local" }).catch(() => null);
    return { success: false, error: "Device passkey verification is only available to linked administrator accounts." };
  }

  const admin = getSafeAdminClient();
  if (!admin) {
    await auth.supabase.auth.signOut({ scope: "local" }).catch(() => null);
    return { success: false, error: "The device security service is unavailable." };
  }

  const headerStore = await headers();
  const userAgent = enrichUserAgentWithClientHints(
    headerStore.get("user-agent") || "",
    headerStore,
  );
  const device = parseSessionDevice(userAgent, headerStore);
  const { data: deviceBoundPasskey, error: passkeyValidationError } = await admin.rpc(
    "is_admin_device_bound_passkey",
    {
      p_user_id: auth.user.id,
      p_credential_id: credentialId,
    },
  );

  if (passkeyValidationError || deviceBoundPasskey !== true) {
    console.error("[ADMIN_DEVICE_PASSKEY] Device recovery rejected an untrusted credential:", passkeyValidationError);
    await admin.from("auth_logs").insert({
      user_id: auth.user.id,
      email: auth.user.email,
      activity_type: "admin_device_passkey_login_blocked",
      metadata: { role: "admin", reason: "credential_not_device_bound" },
    });
    await auth.supabase.auth.signOut({ scope: "local" }).catch(() => null);
    return {
      success: false,
      error: "The registered passkey is not confirmed as a single-device platform credential. Access was not restored.",
    };
  }

  const restored = await restoreAdminDeviceBindingAfterPasskey(
    admin,
    auth.supabase,
    auth.user.id,
    credentialId,
    device,
  );

  if (!restored) {
    await admin.from("auth_logs").insert({
      user_id: auth.user.id,
      email: auth.user.email,
      activity_type: "admin_device_passkey_login_blocked",
      metadata: {
        role: "admin",
        deviceLabel: device.label,
        deviceType: device.deviceType,
        browser: device.browser,
        os: device.os,
      },
    });
    await auth.supabase.auth.signOut({ scope: "local" }).catch(() => null);
    return { success: false, error: "The registered device could not be verified. Access was not restored." };
  }

  await admin.from("auth_logs").insert({
    user_id: auth.user.id,
    email: auth.user.email,
    activity_type: "admin_device_passkey_login_allowed",
    metadata: {
      role: "admin",
      deviceLabel: device.label,
      deviceType: device.deviceType,
      browser: device.browser,
      os: device.os,
    },
  });

  revalidatePath("/admin", "layout");
  return { success: true };
}

export async function unlinkAdminDevice(password: string): Promise<{
  success: boolean;
  error?: string;
  logoutAfterSeconds?: number;
}> {
  const session = await ensureAdminSession("linked");
  if (!session.ok) {
    return { success: false, error: session.error };
  }

  const normalizedPassword = typeof password === "string" ? password : "";
  if (!normalizedPassword) {
    return { success: false, error: "Enter your current password to unlink this device." };
  }

  const binding = await getAdminDeviceBinding(session.admin, session.supabase, session.user.id);
  if (!binding) {
    return { success: false, error: "The current device is no longer linked. Refresh and sign in again." };
  }

  try {
    const config = getServerSupabaseConfig();
    const reauthClient = createSupabaseClient(config.url, config.anonKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
      },
    });

    const { data: reauthData, error: reauthError } =
      await reauthClient.auth.signInWithPassword({
        email: session.email,
        password: normalizedPassword,
      });

    if (reauthError || reauthData.user?.id !== session.user.id) {
      await reauthClient.auth.signOut({ scope: "local" }).catch(() => null);
      return { success: false, error: "The password is incorrect. This device is still linked." };
    }

    // The password check creates a short-lived temporary Auth session. Revoke
    // that temporary session so only the original browser session is affected.
    await reauthClient.auth.signOut({ scope: "local" }).catch(() => null);

    const removed = await unlinkCurrentAdminDevice(
      session.admin,
      session.user.id,
      binding.tokenHash,
      binding.sessionId,
    );
    if (!removed) {
      return { success: false, error: "The device link changed before it could be removed. Please refresh and try again." };
    }

    await session.admin.from("auth_logs").insert({
      user_id: session.user.id,
      email: session.email,
      activity_type: "admin_device_unlinked",
      metadata: {
        role: "admin",
        deviceLabel: binding.deviceLabel,
        deviceType: binding.deviceType,
        browser: binding.browser,
        os: binding.os,
      },
    });

    // Removing the database binding revokes admin access immediately, even
    // while a previously issued access-token JWT is still within its lifetime.
    await session.supabase.auth.signOut({ scope: "local" }).catch(() => null);
    await clearAdminDeviceCookie(session.user.id).catch(() => {});
    // Do not revalidate the admin layout here: keep the success modal visible
    // for the promised five-second logout countdown.
    return { success: true, logoutAfterSeconds: 5 };
  } catch (error) {
    console.error("[ADMIN_DEVICE_UNLINK] Failed to unlink device:", error);
    return { success: false, error: "The device could not be unlinked. No changes were made." };
  }
}
