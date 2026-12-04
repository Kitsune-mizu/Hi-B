"use server";

import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { getAuthenticatedUserSession } from "@/lib/supabase/auth-session";
import { createAdminClient } from "@/lib/supabase/server";
import { getServerSupabaseConfig } from "@/lib/env/server";

const GATE_COOKIE = "hibi_profile_sensitive_gate";
const GATE_TTL_SECONDS = 5 * 60;
const LOCKOUT_MINUTES = 30;
const MAX_PASSWORD_ATTEMPTS = 3;

type SensitiveField = "email" | "phone";

type GateEvent = {
  activity_type: string;
  metadata: Record<string, unknown> | null;
  created_at: string;
};

type GateState = {
  lockedUntil: string | null;
  failedAttempts: number;
  unavailable?: boolean;
};

function getAdminClient() {
  try {
    return createAdminClient();
  } catch {
    return null;
  }
}

async function appendGateEvent(
  userId: string,
  email: string,
  activityType: string,
  metadata: Record<string, unknown> = {},
) {
  const admin = getAdminClient();
  if (!admin) return false;

  const { error } = await admin.from("auth_logs").insert({
    user_id: userId,
    email,
    activity_type: activityType,
    metadata,
  });

  return !error;
}

async function readGateState(userId: string, email: string): Promise<GateState> {
  const admin = getAdminClient();
  if (!admin) {
    return { lockedUntil: null, failedAttempts: 0, unavailable: true };
  }

  const { data, error } = await admin
    .from("auth_logs")
    .select("activity_type, metadata, created_at")
    .eq("user_id", userId)
    .in("activity_type", [
      "profile_sensitive_password_failed",
      "profile_sensitive_password_success",
      "profile_sensitive_password_lockout",
    ])
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) {
    return { lockedUntil: null, failedAttempts: 0, unavailable: true };
  }

  const events = (data || []) as GateEvent[];
  let failedAttempts = 0;
  const now = Date.now();

  for (const event of events) {
    if (event.activity_type === "profile_sensitive_password_lockout") {
      const expiresAt = String(event.metadata?.expiresAt || "");
      const expiry = Date.parse(expiresAt);

      if (Number.isFinite(expiry) && expiry > now) {
        return {
          lockedUntil: new Date(expiry).toISOString(),
          failedAttempts: MAX_PASSWORD_ATTEMPTS,
        };
      }
      break;
    }

    if (event.activity_type === "profile_sensitive_password_success") {
      break;
    }

    if (event.activity_type === "profile_sensitive_password_failed") {
      failedAttempts += 1;
    }
  }

  if (failedAttempts >= MAX_PASSWORD_ATTEMPTS) {
    const lockedUntil = new Date(now + LOCKOUT_MINUTES * 60_000).toISOString();
    const logged = await appendGateEvent(userId, email, "profile_sensitive_password_lockout", {
      expiresAt: lockedUntil,
      durationMinutes: LOCKOUT_MINUTES,
    });

    if (!logged) {
      return { lockedUntil: null, failedAttempts, unavailable: true };
    }

    return { lockedUntil, failedAttempts };
  }

  return { lockedUntil: null, failedAttempts };
}

function makeGateSignature(userId: string, field: SensitiveField, expiresAt: number) {
  const secret = getServerSupabaseConfig().serviceRoleKey;
  return createHmac("sha256", secret)
    .update(userId + ":" + field + ":" + expiresAt)
    .digest("hex");
}

async function setGateCookie(userId: string, field: SensitiveField) {
  const expiresAt = Date.now() + GATE_TTL_SECONDS * 1000;
  const signature = makeGateSignature(userId, field, expiresAt);
  const cookieStore = await cookies();

  cookieStore.set(
    GATE_COOKIE,
    [userId, field, String(expiresAt), signature].join("."),
    {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/account/profile",
      maxAge: GATE_TTL_SECONDS,
    },
  );
}

async function hasValidGateCookie(userId: string, field: SensitiveField) {
  const cookieStore = await cookies();
  const raw = cookieStore.get(GATE_COOKIE)?.value;
  if (!raw) return false;

  const [cookieUserId, cookieField, expiresRaw, signature] = raw.split(".");
  const expiresAt = Number(expiresRaw);

  if (
    cookieUserId !== userId ||
    cookieField !== field ||
    !Number.isFinite(expiresAt) ||
    expiresAt <= Date.now() ||
    !signature
  ) {
    return false;
  }

  try {
    const expected = makeGateSignature(userId, field, expiresAt);
    const receivedBuffer = Buffer.from(signature, "hex");
    const expectedBuffer = Buffer.from(expected, "hex");

    return (
      receivedBuffer.length === expectedBuffer.length &&
      timingSafeEqual(receivedBuffer, expectedBuffer)
    );
  } catch {
    return false;
  }
}

async function clearGateCookie() {
  const cookieStore = await cookies();
  cookieStore.set(GATE_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/account/profile",
    maxAge: 0,
  });
}

export async function getSensitiveEditLockoutState(): Promise<GateState> {
  const auth = await getAuthenticatedUserSession();
  if (!auth.ok) {
    return { lockedUntil: null, failedAttempts: 0, unavailable: true };
  }

  return readGateState(auth.user.id, auth.user.email || "");
}

export async function verifySensitiveEditPassword(
  password: string,
  field: SensitiveField,
): Promise<{
  success: boolean;
  error?: string;
  lockedUntil?: string | null;
  attemptsRemaining?: number;
}> {
  if (
    (field !== "email" && field !== "phone") ||
    typeof password !== "string" ||
    password.length === 0 ||
    password.length > 1024
  ) {
    return { success: false, error: "Enter your current password." };
  }

  const auth = await getAuthenticatedUserSession();
  if (!auth.ok || !auth.user.email) {
    return { success: false, error: "Your session could not be verified. Sign in again." };
  }

  const state = await readGateState(auth.user.id, auth.user.email);
  if (state.unavailable) {
    return { success: false, error: "Security verification is temporarily unavailable." };
  }
  if (state.lockedUntil) {
    return {
      success: false,
      error: "Email and phone editing are locked for 30 minutes.",
      lockedUntil: state.lockedUntil,
    };
  }

  try {
    const config = getServerSupabaseConfig();
    const verifier = createSupabaseClient(config.url, config.anonKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
      },
    });

    const { data, error } = await verifier.auth.signInWithPassword({
      email: auth.user.email,
      password,
    });

    if (error || data.user?.id !== auth.user.id) {
      const isInvalidPassword =
        error !== null &&
        (error.status === 400 || error.code === "invalid_credentials");
      if (!isInvalidPassword) {
        return { success: false, error: "Password verification is temporarily unavailable." };
      }

      const logged = await appendGateEvent(
        auth.user.id,
        auth.user.email,
        "profile_sensitive_password_failed",
      );
      if (!logged) {
        return { success: false, error: "Security verification is temporarily unavailable." };
      }

      const nextState = await readGateState(auth.user.id, auth.user.email);
      if (nextState.unavailable) {
        return { success: false, error: "Security verification is temporarily unavailable." };
      }
      if (nextState.lockedUntil) {
        return {
          success: false,
          error: "Too many incorrect attempts. Email and phone editing are locked for 30 minutes.",
          lockedUntil: nextState.lockedUntil,
          attemptsRemaining: 0,
        };
      }

      return {
        success: false,
        error: "Incorrect password.",
        lockedUntil: null,
        attemptsRemaining: Math.max(0, MAX_PASSWORD_ATTEMPTS - nextState.failedAttempts),
      };
    }

    const logged = await appendGateEvent(
      auth.user.id,
      auth.user.email,
      "profile_sensitive_password_success",
    );
    if (!logged) {
      return { success: false, error: "Security verification is temporarily unavailable." };
    }

    await setGateCookie(auth.user.id, field);
    return { success: true };
  } catch {
    return { success: false, error: "Password verification is temporarily unavailable." };
  }
}

export async function updateProfileNames(input: {
  fullName: string;
  displayName: string;
}) {
  const auth = await getAuthenticatedUserSession();
  if (!auth.ok) return { error: "Not authenticated." };
  if (!input || typeof input !== "object") {
    return { error: "Invalid profile information." };
  }

  const fullName = typeof input.fullName === "string" ? input.fullName.trim() : "";
  const displayName = typeof input.displayName === "string" ? input.displayName.trim() : "";

  if (!fullName || fullName.length > 100) {
    return { error: "Full Name must contain 1–100 characters." };
  }
  if (!displayName || displayName.length > 60) {
    return { error: "Display Name must contain 1–60 characters." };
  }

  const previousMetadata = auth.user.user_metadata || {};
  const { error: metadataError } = await auth.supabase.auth.updateUser({
    data: {
      ...previousMetadata,
      name: fullName,
      display_name: displayName,
    },
  });

  if (metadataError) return { error: "Could not synchronize profile names." };

  const { error: profileError } = await auth.supabase
    .from("users")
    .update({ name: fullName })
    .eq("id", auth.user.id);

  if (profileError) {
    await auth.supabase.auth.updateUser({
      data: {
        ...previousMetadata,
        name: previousMetadata.name ?? null,
        display_name: previousMetadata.display_name ?? null,
      },
    });
    return { error: "Could not save your profile names." };
  }

  revalidatePath("/account");
  revalidatePath("/account/profile");
  return { success: true };
}

export async function updateSensitiveProfileField(
  field: SensitiveField,
  value: string,
) {
  if (
    (field !== "email" && field !== "phone") ||
    typeof value !== "string" ||
    value.length > 254
  ) {
    return { error: "Unsupported or invalid profile field." };
  }

  const auth = await getAuthenticatedUserSession();
  if (!auth.ok) return { error: "Not authenticated." };

  const currentGateState = await readGateState(auth.user.id, auth.user.email || "");
  if (currentGateState.unavailable) {
    return { error: "Security verification is temporarily unavailable." };
  }
  if (currentGateState.lockedUntil) {
    return {
      error: "Email and phone editing are locked for 30 minutes.",
      lockedUntil: currentGateState.lockedUntil,
    };
  }
  if (!(await hasValidGateCookie(auth.user.id, field))) {
    return { error: "Confirm your password again before saving this change." };
  }

  const admin = getAdminClient();
  if (!admin) return { error: "Profile service is temporarily unavailable." };

  const nextValue = value.trim();

  if (field === "email") {
    const normalizedEmail = nextValue.toLowerCase();
    if (
      normalizedEmail.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
    ) {
      return { error: "Enter a valid email address." };
    }

    if (normalizedEmail === auth.user.email?.toLowerCase()) {
      return { error: "This is already your current email address." };
    }

    const { error: authUpdateError } = await admin.auth.admin.updateUserById(
      auth.user.id,
      {
        email: normalizedEmail,
        email_confirm: true,
      },
    );

    if (authUpdateError) {
      return { error: authUpdateError.message || "Could not update your email." };
    }

    const { error: profileUpdateError } = await admin
      .from("users")
      .update({ email: normalizedEmail })
      .eq("id", auth.user.id);

    if (profileUpdateError) {
      await admin.auth.admin.updateUserById(auth.user.id, {
        email: auth.user.email,
        email_confirm: true,
      });
      return { error: "Email update was rolled back because the profile record could not be saved." };
    }

    await auth.supabase.auth.refreshSession();
  } else {
    const normalizedPhone = nextValue.replace(/[^\d+]/g, "");
    if (!/^\+?[1-9]\d{6,14}$/.test(normalizedPhone)) {
      return { error: "Enter a valid international phone number." };
    }

    const { data: oldProfile, error: oldProfileError } = await auth.supabase
      .from("users")
      .select("phone")
      .eq("id", auth.user.id)
      .maybeSingle();
    if (oldProfileError) return { error: "Could not load your current phone number." };

    const previousMetadata = auth.user.user_metadata || {};
    const { error: metadataError } = await auth.supabase.auth.updateUser({
      data: {
        ...previousMetadata,
        phone: normalizedPhone,
      },
    });
    if (metadataError) return { error: "Could not synchronize your phone number." };

    const { error: profileUpdateError } = await auth.supabase
      .from("users")
      .update({ phone: normalizedPhone })
      .eq("id", auth.user.id);

    if (profileUpdateError) {
      await auth.supabase.auth.updateUser({
        data: {
          ...previousMetadata,
          phone: previousMetadata.phone ?? null,
        },
      });
      return { error: "Could not save your phone number." };
    }

    const { data: primaryAddress, error: addressReadError } = await auth.supabase
      .from("user_profile_entries")
      .select("id, entry_value, label, is_primary")
      .eq("user_id", auth.user.id)
      .eq("entry_type", "address")
      .eq("is_primary", true)
      .limit(1)
      .maybeSingle();

    if (addressReadError) {
      await auth.supabase.from("users").update({ phone: oldProfile?.phone ?? null }).eq("id", auth.user.id);
      await auth.supabase.auth.updateUser({
        data: { ...previousMetadata, phone: previousMetadata.phone ?? null },
      });
      return { error: "Could not synchronize your default shipping phone number." };
    }

    if (primaryAddress) {
      let storedAddress: Record<string, unknown> = {};
      try {
        const parsed: unknown = JSON.parse(primaryAddress.entry_value);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          storedAddress = parsed as Record<string, unknown>;
        } else {
          storedAddress = { street: primaryAddress.entry_value };
        }
      } catch {
        storedAddress = { street: primaryAddress.entry_value };
      }

      const { error: addressUpdateError } = await auth.supabase
        .from("user_profile_entries")
        .update({
          entry_value: JSON.stringify({
            ...storedAddress,
            recipientPhone: normalizedPhone,
          }),
        })
        .eq("id", primaryAddress.id)
        .eq("user_id", auth.user.id)
        .eq("entry_type", "address");

      if (addressUpdateError) {
        await auth.supabase.from("users").update({ phone: oldProfile?.phone ?? null }).eq("id", auth.user.id);
        await auth.supabase.auth.updateUser({
          data: { ...previousMetadata, phone: previousMetadata.phone ?? null },
        });
        return { error: "Could not synchronize your default shipping phone number." };
      }
    }
  }

  await clearGateCookie();
  revalidatePath("/account");
  revalidatePath("/account/profile");
  revalidatePath("/account/addresses");
  revalidatePath("/checkout");
  return { success: true };
}
