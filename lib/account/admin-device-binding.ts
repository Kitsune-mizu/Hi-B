import "server-only";

import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import type { SupabaseClient } from "@supabase/supabase-js";
import { extractSessionIdFromAccessToken, type ParsedDeviceInfo } from "@/lib/account/session-device";
import { getServerSupabaseConfig } from "@/lib/env/server";

const COOKIE_PREFIX = "hibi_admin_device_";
const COOKIE_MAX_AGE_SECONDS = 365 * 24 * 60 * 60;
const LAST_SEEN_TOUCH_INTERVAL_MS = 5 * 60 * 1000;
const PASSKEY_INTENT_COOKIE = "hibi_admin_device_passkey_intent";
const PASSKEY_INTENT_MAX_AGE_SECONDS = 5 * 60;

export type AdminDeviceDescriptor = ParsedDeviceInfo;

export interface AdminDeviceBindingStatus {
  deviceLabel: string;
  deviceType: "desktop" | "mobile" | "tablet";
  browser: string;
  os: string;
  linkedAt: string;
  lastSeenAt: string;
  passkeyRegistered: boolean;
}

interface AdminDeviceBindingRow extends AdminDeviceBindingStatus {
  userId: string;
  tokenHash: string;
  sessionId: string;
  passkeyCredentialId: string | null;
  passkeyRecordId: string | null;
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
  | {
      success: false;
      reason:
        | "already_linked"
        | "device_verification_required"
        | "device_recovery_required"
        | "unavailable";
      passkeyCredentialId?: string;
    }
> {
  const sessionId = await getCurrentAuthSessionId(authClient);
  if (!sessionId) return { success: false, reason: "unavailable" };

  const cookieStore = await cookies();
  let token = cookieStore.get(getCookieName(userId))?.value ?? "";
  if (!/^[a-f0-9]{64}$/.test(token)) token = randomBytes(32).toString("hex");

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
        passkeyRegistered: false,
      },
    };
  }

  if (insertError.code !== "23505") {
    console.error("[ADMIN_DEVICE_BIND] Failed to create device binding:", insertError);
    return { success: false, reason: "unavailable" };
  }

  const { data: existing, error: readError } = await admin
    .from("admin_device_links")
    .select(
      "user_id, token_hash, session_id, device_label, device_type, browser, os, linked_at, last_seen_at, passkey_credential_id, passkey_record_id",
    )
    .eq("user_id", userId)
    .maybeSingle();

  if (readError || !existing) return { success: false, reason: "unavailable" };

  if (!safeHashEquals(existing.token_hash, tokenHash)) {
    if (typeof existing.passkey_credential_id === "string" && existing.passkey_credential_id) {
      return {
        success: false,
        reason: "device_verification_required",
        passkeyCredentialId: existing.passkey_credential_id,
      };
    }
    return { success: false, reason: "device_recovery_required" };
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
      passkeyRegistered: !!existing.passkey_credential_id,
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
    .select(
      "user_id, token_hash, session_id, device_label, device_type, browser, os, linked_at, last_seen_at, passkey_credential_id, passkey_record_id",
    )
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
    passkeyCredentialId: data.passkey_credential_id,
    passkeyRecordId: data.passkey_record_id,
    deviceLabel: data.device_label,
    deviceType: data.device_type,
    browser: data.browser,
    os: data.os,
    linkedAt: data.linked_at,
    lastSeenAt: data.last_seen_at,
    passkeyRegistered: !!data.passkey_credential_id,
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
      passkeyRegistered: binding.passkeyRegistered,
    },
  };
}

function isPasskeyAuthenticated(accessToken: string): boolean {
  try {
    const payloadPart = accessToken.split(".")[1];
    if (!payloadPart) return false;
    const payload = JSON.parse(Buffer.from(payloadPart, "base64url").toString("utf8")) as {
      amr?: Array<{ method?: unknown }>;
    };
    return Array.isArray(payload.amr) && payload.amr.some((entry) => entry?.method === "passkey");
  } catch {
    return false;
  }
}

function signPasskeyIntent(payload: string): string {
  return createHmac("sha256", getServerSupabaseConfig().serviceRoleKey)
    .update(payload, "utf8")
    .digest("hex");
}

export async function createAdminDevicePasskeyIntent(userId: string): Promise<void> {
  const expiresAt = Math.floor(Date.now() / 1000) + PASSKEY_INTENT_MAX_AGE_SECONDS;
  const payload = `${userId}.${expiresAt}.${randomBytes(16).toString("hex")}`;
  const value = `${payload}.${signPasskeyIntent(payload)}`;
  const store = await cookies();
  store.set(PASSKEY_INTENT_COOKIE, value, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: PASSKEY_INTENT_MAX_AGE_SECONDS,
  });
}

export async function consumeAdminDevicePasskeyIntent(expectedUserId: string): Promise<boolean> {
  const store = await cookies();
  const value = store.get(PASSKEY_INTENT_COOKIE)?.value ?? "";
  store.delete(PASSKEY_INTENT_COOKIE);

  const parts = value.split(".");
  if (parts.length !== 4) return false;
  const [userId, rawExpiry, nonce, signature] = parts;
  if (!userId || !rawExpiry || !nonce || !signature || userId !== expectedUserId) return false;

  const expiresAt = Number(rawExpiry);
  if (!Number.isInteger(expiresAt) || expiresAt < Math.floor(Date.now() / 1000)) return false;

  const payload = `${userId}.${rawExpiry}.${nonce}`;
  const expected = Buffer.from(signPasskeyIntent(payload), "hex");
  const received = Buffer.from(signature, "hex");
  return expected.length === received.length && timingSafeEqual(expected, received);
}

export async function restoreAdminDeviceBindingAfterPasskey(
  admin: SupabaseClient,
  authClient: SupabaseClient,
  userId: string,
  credentialId: string,
  device: AdminDeviceDescriptor,
): Promise<boolean> {
  const { data: sessionData, error: sessionError } = await authClient.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  const sessionId = extractSessionIdFromAccessToken(accessToken);
  if (sessionError || !accessToken || !sessionId || !isPasskeyAuthenticated(accessToken)) {
    return false;
  }

  const token = randomBytes(32).toString("hex");
  const tokenHash = hashToken(token);
  const now = new Date().toISOString();
  const { data, error } = await admin
    .from("admin_device_links")
    .update({
      token_hash: tokenHash,
      session_id: sessionId,
      device_label: device.label,
      device_type: device.deviceType,
      browser: device.browser,
      os: device.os,
      last_seen_at: now,
      updated_at: now,
    })
    .eq("user_id", userId)
    .eq("passkey_credential_id", credentialId)
    .select("user_id")
    .maybeSingle();

  if (error || !data) {
    if (error) console.error("[ADMIN_DEVICE_BIND] Failed to restore device binding:", error);
    return false;
  }

  await setDeviceCookie(userId, token);
  return true;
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
