import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { getTrustedUserRole } from "@/lib/supabase/user-role";
import { getAdminDeviceLinkRequired } from "@/lib/account/admin-account-mode";
import {
  extractClientIpFromHeaders,
  extractSessionIdFromAccessToken,
  enrichUserAgentWithClientHints,
  parseSessionDevice,
  type SessionDeviceType,
} from "@/lib/account/session-device";

export const dynamic = "force-dynamic";

const SESSION_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;
const HEARTBEAT_DEDUPE_MS = 3 * 60 * 1000;

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
};

interface SanitizedSessionItem {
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

function normalizeDeviceType(value: unknown): SessionDeviceType {
  if (value === "mobile" || value === "tablet" || value === "desktop") {
    return value;
  }
  return "desktop";
}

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

async function authenticateAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !user.email) {
    return { ok: false as const, status: 401, error: "Unauthorized" };
  }

  const role = await getTrustedUserRole(supabase, user.id).catch(() => null);
  if (role !== "admin") {
    return { ok: false as const, status: 403, error: "Forbidden" };
  }

  const deviceLinkRequired = await getAdminDeviceLinkRequired(supabase, user.id).catch(() => true);
  if (deviceLinkRequired) {
    return {
      ok: false as const,
      status: 403,
      error: "Session management is available only for non-linked administrator accounts",
    };
  }

  const { data: activeAdminSession, error: activeSessionError } =
    await supabase.rpc("is_current_admin_auth_session_active");
  if (activeSessionError) {
    return {
      ok: false as const,
      status: 503,
      error: "Unable to verify the current admin session.",
    };
  }
  if (activeAdminSession !== true) {
    return {
      ok: false as const,
      status: 401,
      error: "This admin session has been revoked.",
    };
  }

  const admin = getSafeAdminClient();
  if (!admin) {
    return { ok: false as const, status: 503, error: "Security service unavailable" };
  }

  return {
    ok: true as const,
    supabase,
    user,
    email: user.email,
    deviceLinkRequired,
  };
}

// GET: Fast read-only telemetry untuk polling header & daftar sesi aktif
export async function GET() {
  const auth = await authenticateAdmin();
  if (!auth.ok) {
    return NextResponse.json(
      { success: false, error: auth.error },
      { status: auth.status, headers: NO_STORE_HEADERS },
    );
  }

  const admin = getSafeAdminClient();
  if (!admin) {
    return NextResponse.json(
      { success: false, error: "Telemetry service unavailable" },
      { status: 503, headers: NO_STORE_HEADERS },
    );
  }

  const adminUsersQuery = admin
    .from("users")
    .select("id, name, email")
    .eq("role", "admin");
  if (!auth.deviceLinkRequired) {
    adminUsersQuery.eq("id", auth.user.id);
  }

  const [{ data: sessionData }, headerStore, { data: adminUsers }] =
    await Promise.all([
      auth.supabase.auth.getSession(),
      headers(),
      adminUsersQuery,
    ]);

  const currentSessionId = extractSessionIdFromAccessToken(
    sessionData.session?.access_token,
  );
  const currentParsed = parseSessionDevice(enrichUserAgentWithClientHints(headerStore.get("user-agent") || "", headerStore), headerStore);
  const currentIp = formatNetworkIp(extractClientIpFromHeaders(headerStore));
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  const adminMap = new Map<string, { name: string; email: string }>();
  (adminUsers || []).forEach((u) => {
    adminMap.set(u.id, {
      name:
        (typeof u.name === "string" && u.name.trim()) ||
        (typeof u.email === "string" ? u.email.split("@")[0] : "Administrator"),
      email: typeof u.email === "string" ? u.email : "",
    });
  });

  const currentAdminInfo = adminMap.get(auth.user.id) || {
    name:
      (typeof auth.user.user_metadata?.name === "string" &&
        auth.user.user_metadata.name.trim()) ||
      auth.email.split("@")[0],
    email: auth.email,
  };

  const adminIds = Array.from(new Set([auth.user.id, ...adminMap.keys()]));

  const { data: sessionLogs } = await admin
    .from("auth_logs")
    .select("user_id, email, activity_type, metadata, created_at")
    .in("user_id", adminIds)
    .in("activity_type", [
      "session_heartbeat",
      "session_signed_out",
      "session_revoke_others",
    ])
    .order("created_at", { ascending: false })
    .limit(80);

  const logs = sessionLogs || [];
  const userRevokeCutoff = new Map<string, number>();
  const signedOutSessionIds = new Set<string>();
  const signedOutDeviceCutoff = new Map<string, number>();

  for (const log of logs) {
    const meta = (log.metadata as Record<string, unknown> | null) || {};
    const logTime = Date.parse(log.created_at);
    const uid = String(log.user_id || "");

    if (log.activity_type === "session_revoke_others" && uid) {
      const prev = userRevokeCutoff.get(uid) || 0;
      if (logTime > prev) userRevokeCutoff.set(uid, logTime);
    }

    if (log.activity_type === "session_signed_out") {
      const sid = typeof meta.sessionId === "string" ? meta.sessionId : null;
      if (sid) signedOutSessionIds.add(sid);

      const dLabel =
        typeof meta.deviceLabel === "string" ? meta.deviceLabel : "";
      if (uid && dLabel && Number.isFinite(logTime)) {
        const key = `${uid}:${dLabel}`;
        const prev = signedOutDeviceCutoff.get(key) || 0;
        if (logTime > prev) signedOutDeviceCutoff.set(key, logTime);
      }
    }
  }

  const rawSessionsMap = new Map<
    string,
    Omit<SanitizedSessionItem, "slotNumber">
  >();

  const currentKey = currentSessionId || `current:${auth.user.id}`;
  rawSessionsMap.set(currentKey, {
    id: currentKey,
    sessionId: currentSessionId,
    userId: auth.user.id,
    adminName: currentAdminInfo.name,
    adminEmail: currentAdminInfo.email,
    deviceLabel: currentParsed.label,
    deviceType: currentParsed.deviceType,
    browser: currentParsed.browser,
    os: currentParsed.os,
    ipAddress: currentIp,
    signedInAt: auth.user.last_sign_in_at || nowIso,
    lastActiveAt: nowIso,
    isCurrent: true,
    isOwnAccount: true,
  });

  for (const log of logs) {
    if (log.activity_type !== "session_heartbeat") continue;
    const uid = String(log.user_id || "");
    if (!uid) continue;

    const logTime = Date.parse(log.created_at);
    const minValid = Math.max(
      userRevokeCutoff.get(uid) || 0,
      nowMs - SESSION_WINDOW_MS,
    );
    if (!Number.isFinite(logTime) || logTime < minValid) continue;

    const meta = (log.metadata as Record<string, unknown> | null) || {};
    const sid = typeof meta.sessionId === "string" ? meta.sessionId : null;

    if (sid && (sid === currentSessionId || signedOutSessionIds.has(sid))) {
      continue;
    }

    const deviceLabel =
      typeof meta.deviceLabel === "string" && meta.deviceLabel
        ? meta.deviceLabel
        : "Desktop Browser";
    const os = typeof meta.os === "string" ? meta.os : "Unknown OS";
    const browser = typeof meta.browser === "string" ? meta.browser : "Browser";
    const deviceType = normalizeDeviceType(meta.deviceType);

    const deviceCutoff =
      signedOutDeviceCutoff.get(`${uid}:${deviceLabel}`) || 0;
    if (!sid && logTime <= deviceCutoff) continue;

    if (
      !sid &&
      uid === auth.user.id &&
      deviceLabel === currentParsed.label &&
      os === currentParsed.os
    ) {
      continue;
    }

    const dedupeKey = sid || `hb:${uid}:${deviceLabel}:${os}`;
    if (rawSessionsMap.has(dedupeKey)) continue;

    const owner = adminMap.get(uid) || {
      name:
        (typeof meta.adminName === "string" && meta.adminName) ||
        (typeof log.email === "string"
          ? log.email.split("@")[0]
          : "Administrator"),
      email: typeof log.email === "string" ? log.email : "",
    };

    rawSessionsMap.set(dedupeKey, {
      id: dedupeKey,
      sessionId: sid,
      userId: uid,
      adminName: owner.name,
      adminEmail: owner.email,
      deviceLabel,
      deviceType,
      browser,
      os,
      ipAddress: formatNetworkIp(
        typeof meta.ipAddress === "string" ? meta.ipAddress : null,
      ),
      signedInAt:
        typeof meta.signedInAt === "string" && meta.signedInAt
          ? meta.signedInAt
          : log.created_at,
      lastActiveAt: log.created_at,
      isCurrent: false,
      isOwnAccount: uid === auth.user.id,
    });
  }

  const sorted = Array.from(rawSessionsMap.values()).sort((a, b) => {
    const timeA = Date.parse(a.signedInAt) || 0;
    const timeB = Date.parse(b.signedInAt) || 0;
    if (timeA !== timeB) return timeA - timeB;
    return a.id.localeCompare(b.id);
  });

  const sessions: SanitizedSessionItem[] = sorted.map((item, idx) => ({
    ...item,
    slotNumber: idx + 1,
  }));

  const currentSlot =
    sessions.find((s) => s.isCurrent)?.slotNumber ?? 1;

  return NextResponse.json(
    {
      success: true,
      data: {
        slotNumber: currentSlot,
        activeCount: sessions.length,
        sessions,
        serverTime: nowIso,
      },
    },
    { headers: NO_STORE_HEADERS },
  );
}

// POST: Heartbeat ter-throttle & aksi mutasi sesi (revoke / signout)
export async function POST(request: NextRequest) {
  const auth = await authenticateAdmin();
  if (!auth.ok) {
    return NextResponse.json(
      { success: false, error: auth.error },
      { status: auth.status, headers: NO_STORE_HEADERS },
    );
  }

  const admin = getSafeAdminClient();
  if (!admin) {
    return NextResponse.json(
      { success: false, error: "Telemetry service unavailable" },
      { status: 503, headers: NO_STORE_HEADERS },
    );
  }

  const body = (await request.json().catch(() => ({}))) as Record<
    string,
    unknown
  >;
  const action = typeof body.action === "string" ? body.action : "heartbeat";

  const [{ data: sessionData }, headerStore] = await Promise.all([
    auth.supabase.auth.getSession(),
    headers(),
  ]);

  const currentSessionId = extractSessionIdFromAccessToken(
    sessionData.session?.access_token,
  );
  const parsed = parseSessionDevice(enrichUserAgentWithClientHints(headerStore.get("user-agent") || "", headerStore), headerStore);
  const ipAddress = extractClientIpFromHeaders(headerStore);

  if (action === "heartbeat") {
    const { data: recentLogs } = await admin
      .from("auth_logs")
      .select("metadata, created_at")
      .eq("user_id", auth.user.id)
      .eq("activity_type", "session_heartbeat")
      .order("created_at", { ascending: false })
      .limit(8);

    const cutoff = Date.now() - HEARTBEAT_DEDUPE_MS;
    const isFresh = (recentLogs || []).some((row) => {
      const meta = (row.metadata as Record<string, unknown> | null) || {};
      const rowSid = typeof meta.sessionId === "string" ? meta.sessionId : null;
      const rowLabel =
        typeof meta.deviceLabel === "string" ? meta.deviceLabel : null;
      const sameDevice = currentSessionId
        ? rowSid === currentSessionId
        : rowLabel === parsed.label;
      return sameDevice && Date.parse(row.created_at) > cutoff;
    });

    if (!isFresh) {
      const { data: profile } = await admin
        .from("users")
        .select("name")
        .eq("id", auth.user.id)
        .maybeSingle();

      const adminName =
        (typeof profile?.name === "string" && profile.name.trim()) ||
        (typeof auth.user.user_metadata?.name === "string" &&
          auth.user.user_metadata.name.trim()) ||
        auth.email.split("@")[0];

      await admin.from("auth_logs").insert({
        user_id: auth.user.id,
        email: auth.email,
        activity_type: "session_heartbeat",
        metadata: {
          role: "admin",
          adminName,
          sessionId: currentSessionId,
          deviceLabel: parsed.label,
          deviceType: parsed.deviceType,
          browser: parsed.browser,
          os: parsed.os,
          ipAddress,
          signedInAt: auth.user.last_sign_in_at || new Date().toISOString(),
        },
      });
    }

    return NextResponse.json(
      { success: true, deduplicated: isFresh },
      { headers: NO_STORE_HEADERS },
    );
  }

  if (action === "revoke") {
    const targetSessionId =
      typeof body.targetSessionId === "string" ? body.targetSessionId : null;
    const targetUserId =
      typeof body.targetUserId === "string" && body.targetUserId
        ? body.targetUserId
        : auth.user.id;
    const targetDeviceLabel =
      typeof body.targetDeviceLabel === "string" ? body.targetDeviceLabel : "";

    if (targetUserId !== auth.user.id) {
      return NextResponse.json(
        { success: false, error: "Only sessions belonging to your own admin account can be revoked." },
        { status: 403, headers: NO_STORE_HEADERS },
      );
    }

    if (
      !targetSessionId ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(targetSessionId)
    ) {
      return NextResponse.json(
        { success: false, error: "This session cannot be revoked because its session ID is unavailable. Refresh the session list and try again." },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }

    if (!currentSessionId || targetSessionId === currentSessionId) {
      return NextResponse.json(
        { success: false, error: "You cannot revoke the session currently in use." },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }

    const { data: revoked, error: revokeError } = await admin.rpc(
      "revoke_admin_auth_session",
      {
        p_user_id: targetUserId,
        p_session_id: targetSessionId,
        p_current_session_id: currentSessionId,
        p_revoked_by: auth.user.id,
        p_device_label: targetDeviceLabel,
      },
    );

    if (revokeError) {
      console.error("[ADMIN_SESSION_REVOKE_ERROR]", revokeError);
      return NextResponse.json(
        { success: false, error: "Failed to revoke this admin session." },
        { status: 500, headers: NO_STORE_HEADERS },
      );
    }

    if (revoked !== true) {
      return NextResponse.json(
        { success: false, error: "This session is no longer active. Refresh the session list." },
        { status: 409, headers: NO_STORE_HEADERS },
      );
    }

    return NextResponse.json({ success: true }, { headers: NO_STORE_HEADERS });
  }

  if (action === "revoke-others") {
    const { error } = await auth.supabase.auth.signOut({ scope: "others" });
    if (error) {
      return NextResponse.json(
        { success: false, error: "Failed to revoke other sessions." },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }

    await admin.from("auth_logs").insert({
      user_id: auth.user.id,
      email: auth.email,
      activity_type: "session_revoke_others",
      metadata: {
        role: "admin",
        scope: "others",
        keepSessionId: currentSessionId,
        keepDeviceLabel: parsed.label,
      },
    });

    return NextResponse.json({ success: true }, { headers: NO_STORE_HEADERS });
  }

  if (action === "signout") {
    await admin.from("auth_logs").insert({
      user_id: auth.user.id,
      email: auth.email,
      activity_type: "session_signed_out",
      metadata: {
        role: "admin",
        sessionId: currentSessionId,
        deviceLabel: parsed.label,
      },
    });

    const { error } = await auth.supabase.auth.signOut();
    if (error) {
      return NextResponse.json(
        { success: false, error: "Failed to sign out." },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }

    return NextResponse.json({ success: true }, { headers: NO_STORE_HEADERS });
  }

  return NextResponse.json(
    { success: false, error: "Unsupported action" },
    { status: 400, headers: NO_STORE_HEADERS },
  );
}