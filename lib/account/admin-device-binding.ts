import "server-only";

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import type { SupabaseClient } from "@supabase/supabase-js";
import { extractSessionIdFromAccessToken, type ParsedDeviceInfo } from "@/lib/account/session-device";

const COOKIE_PREFIX = "hibi_admin_device_";
const COOKIE_MAX_AGE_SECONDS = 365 * 24 * 60 * 60;
const LAST_SEEN_TOUCH_INTERVAL_MS = 5 * 60 * 1000;

export type AdminDeviceDescriptor = ParsedDeviceInfo;

export interface AdminDeviceBindingStatus {
  deviceLabel: string;
  deviceType: "desktop" | "mobile" | "tablet";
  browser: string;
  os: string;
  linkedAt: string;
  lastSeenAt: string;
}

interface AdminDeviceBindingRow extends AdminDeviceBindingStatus {
  userId: string;
  tokenHash: string;
  sessionId: string;
}

async function getCurrentAuthSessionId(authClient: SupabaseClient): Promise<string | null> {
  const { data, error } = await authClient.auth.getSession();
  if (error || !data.session?.access_token) return null;
  return extractSessionIdFromAccessToken(data.session.access_token);
}

function getCookieName(userId: string): string {
  return `${COOKIE_PREFIX}${userId}`;
}

function hashToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

function safeHashEquals(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left, "hex");
  const rightBuffer = Buffer.from(right, "hex");
  return (
    leftBuffer.length === 32 &&
    rightBuffer.length === 32 &&
    timingSafeEqual(leftBuffer, rightBuffer)
  );
}

async function setDeviceCookie(userId: string, token: string): Promise<void> {
  const store = await cookies();
  store.set(getCookieName(userId), token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: COOKIE_MAX_AGE_SECONDS,
  });
}

export async function clearAdminDeviceCookie(userId: string): Promise<void> {
  const store = await cookies();
  store.delete(getCookieName(userId));
}

async function readCurrentToken(userId: string): Promise<string | null> {
  const store = await cookies();
  const token = store.get(getCookieName(userId))?.value;
  return token && /^[a-f0-9]{64}$/.test(token) ? token : null;
}

export async function bindAdminDeviceOnLogin(
  admin: SupabaseClient,
  authClient: SupabaseClient,
  userId: string,
  device: AdminDeviceDescriptor,
): Promise<
  | { success: true; status: AdminDeviceBindingStatus }
  | { success: false; reason: "already_linked" | "unavailable" }
> {
  const sessionId = await getCurrentAuthSessionId(authClient);
  if (!sessionId) return { success: false, reason: "unavailable" };

  const cookieStore = await cookies();
  let token = cookieStore.get(getCookieName(userId))?.value ?? "";
  if (!/^[a-f0-9]{64}$/.test(token)) {
    token = randomBytes(32).toString("hex");
  }

  const tokenHash = hashToken(token);
  const deviceValues = {
    device_label: device.label,
    device_type: device.deviceType,
    browser: device.browser,
    os: device.os,
  };

  const { error: insertError } = await admin.from("admin_device_links").insert({
    user_id: userId,
    token_hash: tokenHash,
    session_id: sessionId,
    ...deviceValues,
  });

  if (!insertError) {
    await setDeviceCookie(userId, token);
    const now = new Date().toISOString();
    return {
      success: true,
      status: {
        deviceLabel: device.label,
        deviceType: device.deviceType,
        browser: device.browser,
        os: device.os,
        linkedAt: now,
        lastSeenAt: now,
      },
    };
  }

  // A unique-key conflict means another request has already completed the
  // first-device bind. Only the browser holding that exact token may proceed.
  if (insertError.code !== "23505") {
    console.error("[ADMIN_DEVICE_BIND] Failed to create device binding:", insertError);
    return { success: false, reason: "unavailable" };
  }

  const { data: existing, error: readError } = await admin
    .from("admin_device_links")
    .select("user_id, token_hash, session_id, device_label, device_type, browser, os, linked_at, last_seen_at")
    .eq("user_id", userId)
    .maybeSingle();

  if (readError || !existing) {
    return { success: false, reason: "unavailable" };
  }
  if (!safeHashEquals(existing.token_hash, tokenHash)) {
    return { success: false, reason: "already_linked" };
  }

  const now = new Date().toISOString();
  const { error: updateError } = await admin
    .from("admin_device_links")
    .update({
      ...deviceValues,
      session_id: sessionId,
      last_seen_at: now,
      updated_at: now,
    })
    .eq("user_id", userId)
    .eq("token_hash", tokenHash);

  if (updateError) {
    console.error("[ADMIN_DEVICE_BIND] Failed to update device heartbeat:", updateError);
    return { success: false, reason: "unavailable" };
  }

  await setDeviceCookie(userId, token);
  return {
    success: true,
    status: {
      deviceLabel: existing.device_label,
      deviceType: existing.device_type,
      browser: existing.browser,
      os: existing.os,
      linkedAt: existing.linked_at,
      lastSeenAt: now,
    },
  };
}

export async function getAdminDeviceBinding(
  admin: SupabaseClient,
  authClient: SupabaseClient,
  userId: string,
  touchLastSeen = false,
): Promise<AdminDeviceBindingRow | null> {
  const [token, sessionId] = await Promise.all([
    readCurrentToken(userId),
    getCurrentAuthSessionId(authClient),
  ]);
  if (!token || !sessionId) return null;

  const tokenHash = hashToken(token);
  const { data, error } = await admin
    .from("admin_device_links")
    .select("user_id, token_hash, session_id, device_label, device_type, browser, os, linked_at, last_seen_at")
    .eq("user_id", userId)
    .maybeSingle();

  if (
    error ||
    !data ||
    !safeHashEquals(data.token_hash, tokenHash) ||
    data.session_id !== sessionId
  ) {
    return null;
  }

  const status: AdminDeviceBindingRow = {
    userId,
    tokenHash,
    sessionId,
    deviceLabel: data.device_label,
    deviceType: data.device_type,
    browser: data.browser,
    os: data.os,
    linkedAt: data.linked_at,
    lastSeenAt: data.last_seen_at,
  };

  if (touchLastSeen) {
    const lastSeenMs = Date.parse(data.last_seen_at);
    if (!Number.isFinite(lastSeenMs) || Date.now() - lastSeenMs >= LAST_SEEN_TOUCH_INTERVAL_MS) {
      const now = new Date().toISOString();
      const { error: touchError } = await admin
        .from("admin_device_links")
        .update({ last_seen_at: now, updated_at: now })
        .eq("user_id", userId)
        .eq("token_hash", tokenHash);

      if (touchError) {
        console.error("[ADMIN_DEVICE_BIND] Failed to update last-seen timestamp:", touchError);
      } else {
        status.lastSeenAt = now;
      }
    }
  }

  return status;
}

export async function verifyAdminDeviceBinding(
  admin: SupabaseClient,
  authClient: SupabaseClient,
  userId: string,
  touchLastSeen = false,
): Promise<{ ok: true; status: AdminDeviceBindingStatus } | { ok: false }> {
  const binding = await getAdminDeviceBinding(admin, authClient, userId, touchLastSeen);
  if (!binding) return { ok: false };

  return {
    ok: true,
    status: {
      deviceLabel: binding.deviceLabel,
      deviceType: binding.deviceType,
      browser: binding.browser,
      os: binding.os,
      linkedAt: binding.linkedAt,
      lastSeenAt: binding.lastSeenAt,
    },
  };
}

export async function unlinkCurrentAdminDevice(
  admin: SupabaseClient,
  userId: string,
  tokenHash: string,
  sessionId: string,
): Promise<boolean> {
  const { data, error } = await admin
    .from("admin_device_links")
    .delete()
    .eq("user_id", userId)
    .eq("token_hash", tokenHash)
    .eq("session_id", sessionId)
    .select("user_id")
    .maybeSingle();

  return !error && !!data;
}
