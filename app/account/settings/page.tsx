import { headers } from "next/headers";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { SettingsContent } from "@/components/account/settings-content";
import { USER_ROLES } from "@/lib/constants";
import {
  recordCustomerSessionHeartbeat,
  type CustomerNotificationPreferences,
} from "@/app/actions/account-settings";
import {
  extractClientIpFromHeaders,
  extractSessionIdFromAccessToken,
  parseSessionDevice,
  type CustomerActiveSession,
  type SessionDeviceType,
} from "@/lib/account/session-device";

export const metadata = {
  title: "Settings | Hikaru Bouken",
  description: "Manage your customer account settings, notifications, sessions, and security preferences",
};

const SESSION_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;

function normalizeSessionDeviceType(value: unknown): SessionDeviceType {
  if (value === "mobile" || value === "tablet" || value === "desktop") {
    return value;
  }
  return "desktop";
}

async function loadCustomerSettingsData(userId: string) {
  await recordCustomerSessionHeartbeat();

  const supabase = await createClient();
  const [{ data: sessionData }, headerList] = await Promise.all([
    supabase.auth.getSession(),
    headers(),
  ]);

  const currentSessionId = extractSessionIdFromAccessToken(
    sessionData.session?.access_token,
  );
  const currentUserAgent = headerList.get("user-agent") || "";
  const currentParsed = parseSessionDevice(currentUserAgent);
  const currentIp = extractClientIpFromHeaders(headerList);
  const nowMs = Date.now();

  const currentSession: CustomerActiveSession = {
    id: currentSessionId || "current-device",
    deviceLabel: currentParsed.label,
    deviceType: currentParsed.deviceType,
    os: currentParsed.os,
    ipAddress: currentIp,
    lastActiveAt: new Date(nowMs).toISOString(),
    isCurrent: true,
  };

  const adminSupabase = createAdminClient();

  const [passwordHistoryRes, notifSettingsRes, loginHistoryRes, sessionLogsRes] =
    await Promise.all([
      adminSupabase
        .from("password_history")
        .select("id, created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(1),
      supabase
        .from("notification_settings")
        .select("app_new_order, app_low_stock, app_product_update")
        .eq("user_id", userId)
        .maybeSingle(),
      adminSupabase
        .from("login_history")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(15),
      adminSupabase
        .from("auth_logs")
        .select("id, activity_type, metadata, created_at")
        .eq("user_id", userId)
        .in("activity_type", [
          "session_heartbeat",
          "session_signed_out",
          "session_revoke_others",
        ])
        .order("created_at", { ascending: false })
        .limit(40),
    ]);

  const loginRows = (loginHistoryRes.data || []) as Record<string, unknown>[];
  const latestLoginRecord = loginRows[0] || null;
  const recordedUserAgent =
    typeof latestLoginRecord?.user_agent === "string"
      ? latestLoginRecord.user_agent
      : "";
  const lastSignInDevice = recordedUserAgent.trim()
    ? parseSessionDevice(recordedUserAgent).label
    : currentParsed.label;

  const sessionLogs = sessionLogsRes.data || [];
  let revokeCutoffMs = 0;
  const signedOutSessionIds = new Set<string>();

  for (const log of sessionLogs) {
    const meta = (log.metadata as Record<string, unknown> | null) || {};
    const logTime = Date.parse(log.created_at);

    if (log.activity_type === "session_revoke_others" && logTime > revokeCutoffMs) {
      revokeCutoffMs = logTime;
    }

    if (log.activity_type === "session_signed_out") {
      const sid = typeof meta.sessionId === "string" ? meta.sessionId : null;
      if (sid) {
        signedOutSessionIds.add(sid);
      }
    }
  }

  const minActiveTime = Math.max(revokeCutoffMs, nowMs - SESSION_WINDOW_MS);
  const otherSessionsMap = new Map<string, CustomerActiveSession>();

  for (const log of sessionLogs) {
    if (log.activity_type !== "session_heartbeat") continue;
    const logTime = Date.parse(log.created_at);
    if (!Number.isFinite(logTime) || logTime < minActiveTime) continue;

    const meta = (log.metadata as Record<string, unknown> | null) || {};
    const sid = typeof meta.sessionId === "string" ? meta.sessionId : null;
    if (sid && (sid === currentSessionId || signedOutSessionIds.has(sid))) {
      continue;
    }

    const rawUa = typeof meta.userAgent === "string" ? meta.userAgent : "";
    const parsed = rawUa
      ? parseSessionDevice(rawUa)
      : {
          label:
            typeof meta.deviceLabel === "string"
              ? meta.deviceLabel
              : "Unknown Device",
          deviceType: normalizeSessionDeviceType(meta.deviceType),
          browser: "Browser",
          os: typeof meta.os === "string" ? meta.os : "Unknown OS",
        };

    if (!sid && parsed.label === currentParsed.label) {
      continue;
    }

    const dedupeKey = sid || `hb:${parsed.label}:${parsed.os}`;
    if (!otherSessionsMap.has(dedupeKey)) {
      otherSessionsMap.set(dedupeKey, {
        id: dedupeKey,
        deviceLabel: parsed.label,
        deviceType: parsed.deviceType,
        os: parsed.os,
        ipAddress:
          typeof meta.ipAddress === "string" && meta.ipAddress
            ? meta.ipAddress
            : null,
        lastActiveAt: log.created_at,
        isCurrent: false,
      });
    }
  }

  for (const row of loginRows) {
    const createdAt = typeof row.created_at === "string" ? row.created_at : "";
    const rowTime = Date.parse(createdAt);
    if (!Number.isFinite(rowTime) || rowTime < minActiveTime) continue;

    const ua = typeof row.user_agent === "string" ? row.user_agent : "";
    if (!ua.trim()) continue;

    const parsed = parseSessionDevice(ua);
    if (parsed.label === currentParsed.label && parsed.os === currentParsed.os) {
      continue;
    }

    const alreadyTracked = Array.from(otherSessionsMap.values()).some(
      (item) => item.deviceLabel === parsed.label && item.os === parsed.os,
    );
    if (alreadyTracked) continue;

    const rowId =
      typeof row.id === "string"
        ? `login:${row.id}`
        : `login:${parsed.label}:${createdAt}`;
    const ipAddress =
      typeof row.ip_address === "string" && row.ip_address ? row.ip_address : null;

    otherSessionsMap.set(rowId, {
      id: rowId,
      deviceLabel: parsed.label,
      deviceType: parsed.deviceType,
      os: parsed.os,
      ipAddress,
      lastActiveAt: createdAt,
      isCurrent: false,
    });
  }

  const otherSessions = Array.from(otherSessionsMap.values()).sort(
    (a, b) => Date.parse(b.lastActiveAt) - Date.parse(a.lastActiveAt),
  );

  const rawNotif = notifSettingsRes.data;
  const initialPreferences: CustomerNotificationPreferences = {
    orderUpdates: rawNotif?.app_new_order ?? true,
    restockAlerts: rawNotif?.app_low_stock ?? true,
    productDrops: rawNotif?.app_product_update ?? true,
  };

  return {
    currentSession,
    otherSessions,
    lastSignInDevice,
    passwordHistory: passwordHistoryRes.data || [],
    initialPreferences,
  };
}

export default async function CustomerSettingsPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login?redirect=/account/settings");
  }

  const { data: profile } = await supabase
    .from("users")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.role !== USER_ROLES.CUSTOMER) {
    redirect("/admin/dashboard");
  }

  const {
    currentSession,
    otherSessions,
    lastSignInDevice,
    passwordHistory,
    initialPreferences,
  } = await loadCustomerSettingsData(user.id);

  return (
    <div className="mx-auto w-full max-w-4xl py-2 sm:py-4">
      <div className="mb-6 sm:mb-8">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <span className="h-0.5 w-6 rounded-full bg-red-600" />
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.25em] text-slate-400">
            SYS-CONFIG // SECURITY
          </span>
          <span className="inline-flex items-center gap-1 rounded bg-[#FFE600] px-1.5 py-0.5 font-mono text-[9px] font-black uppercase tracking-wider text-slate-950 shadow-xs">
            VAULT
          </span>
        </div>
        <h1 className="mb-2 flex flex-wrap items-baseline gap-y-1 font-heading text-2xl font-bold uppercase sm:text-3xl">
          <span className="mr-2 select-none normal-case text-red-600">|</span>
          <span>SETTINGS</span>
          <span className="mx-2 font-bold normal-case text-red-600">/</span>
          <span className="text-lg font-bold normal-case text-slate-700 sm:text-2xl">
            設定
          </span>
        </h1>
        <p className="pl-4 text-xs font-medium uppercase tracking-wider text-slate-400">
          Manage your account settings, notification alerts, active sessions, and security.
        </p>
      </div>

      <SettingsContent
        initialUser={user}
        currentSession={currentSession}
        initialOtherSessions={otherSessions}
        lastSignInDevice={lastSignInDevice}
        passwordHistory={passwordHistory}
        initialPreferences={initialPreferences}
      />
    </div>
  );
}