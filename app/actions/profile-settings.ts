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

type SensitiveProfileUpdateResult = {
  success?: boolean;
  error?: string;
  pendingVerification?: boolean;
  phone?: string;
  lockedUntil?: string | null;
  attemptsRemaining?: number;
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
  _metadata: Record<string, unknown> = {},
) {
  const admin = getAdminClient();
  if (!admin) return false;

  const outcome =
    activityType === "profile_sensitive_password_failed" ? "failed" : "success";
  const { data, error } = await admin.rpc("record_auth_security_attempt", {
    p_user_id: userId,
    p_email: email,
    p_scope: "profile_sensitive_password",
    p_outcome: outcome,
    p_max_attempts: MAX_PASSWORD_ATTEMPTS,
    p_lockout_minutes: LOCKOUT_MINUTES,
  });

  if (error || !data || typeof data !== "object") return false;
  const status = (data as { status?: string }).status;
  return outcome === "failed"
    ? status === "failed" || status === "locked"
    : status === "success";
}

async function readGateState(userId: string, email: string): Promise<GateState> {
  const admin = getAdminClient();
  if (!admin) {
    return { lockedUntil: null, failedAttempts: 0, unavailable: true };
  }

  const { data, error } = await admin.rpc("record_auth_security_attempt", {
    p_user_id: userId,
    p_email: email,
    p_scope: "profile_sensitive_password",
    p_outcome: "check",
    p_max_attempts: MAX_PASSWORD_ATTEMPTS,
    p_lockout_minutes: LOCKOUT_MINUTES,
  });

  if (error || !data || typeof data !== "object") {
    return { lockedUntil: null, failedAttempts: 0, unavailable: true };
  }

  const state = data as {
    status?: string;
    lockedUntil?: string | null;
    failedAttempts?: number;
  };

  if (state.status === "locked" && state.lockedUntil) {
    return {
      lockedUntil: state.lockedUntil,
      failedAttempts: MAX_PASSWORD_ATTEMPTS,
    };
  }

  if (state.status !== "ready") {
    return { lockedUntil: null, failedAttempts: 0, unavailable: true };
  }

  return {
    lockedUntil: null,
    failedAttempts: Math.max(0, Math.min(MAX_PASSWORD_ATTEMPTS, state.failedAttempts ?? 0)),
  };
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
): Promise<SensitiveProfileUpdateResult> {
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

    const siteOrigin =
      process.env.NEXT_PUBLIC_SITE_URL ||
      process.env.NEXT_PUBLIC_APP_URL ||
      (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000");
    let emailRedirectTo: string;

    try {
      const callbackUrl = new URL("/auth/callback", siteOrigin);
      callbackUrl.searchParams.set("type", "email_change");
      callbackUrl.searchParams.set("next", "/account/profile");
      emailRedirectTo = callbackUrl.toString();
    } catch {
      return { error: "Email verification is temporarily unavailable." };
    }

    const { error: authUpdateError } = await auth.supabase.auth.updateUser(
      { email: normalizedEmail },
      { emailRedirectTo },
    );

    if (authUpdateError) {
      return { error: authUpdateError.message || "Could not request an email change." };
    }

    // Keep users.email unchanged until Supabase Auth confirms the new address.
    await clearGateCookie();
    revalidatePath("/account/profile");
    return { success: true, pendingVerification: true };
  } else {
    const normalizedPhone = nextValue.replace(/[^\d+]/g, "");
    if (!/^\+?[1-9]\d{6,14}$/.test(normalizedPhone)) {
      return { error: "Enter a valid international phone number." };
    }

    if (process.env.HIBI_PHONE_CHANGE_ENABLED !== "true") {
      return {
        error: "Phone changes are disabled until Supabase Phone confirmations and an SMS provider are configured. Set HIBI_PHONE_CHANGE_ENABLED=true only after verifying that configuration.",
      };
    }

    const { data: profile, error: profileReadError } = await auth.supabase
      .from("users")
      .select("phone")
      .eq("id", auth.user.id)
      .maybeSingle();
    if (profileReadError) {
      return { error: "Could not load your current phone number." };
    }

    const admin = getAdminClient();
    if (!admin) {
      return { error: "Profile service is temporarily unavailable." };
    }

    const { data: reservationCreated, error: reservationError } = await admin.rpc(
      "reserve_auth_phone_change",
      {
        p_user_id: auth.user.id,
        p_phone_number: normalizedPhone,
        p_ttl_minutes: 65,
      },
    );

    if (reservationError) {
      return { error: "Could not reserve this phone number for verification. Please try again." };
    }
    if (reservationCreated !== true) {
      return { error: "This phone number already has a pending verification request for another account." };
    }

    const { data: phoneUpdateData, error: phoneUpdateError } =
      await auth.supabase.auth.updateUser({ phone: normalizedPhone });

    if (phoneUpdateError) {
      await admin.rpc("release_auth_phone_change", {
        p_user_id: auth.user.id,
        p_phone_number: normalizedPhone,
      });
      return { error: phoneUpdateError.message || "Could not request a phone change." };
    }

    const pendingPhone = (
      phoneUpdateData.user as typeof phoneUpdateData.user & { new_phone?: string | null }
    )?.new_phone;

    if (pendingPhone === normalizedPhone) {
      // Supabase will only commit the new phone after the phone_change OTP is verified.
      return {
        success: true,
        pendingVerification: true,
        phone: normalizedPhone,
      };
    }

    // Require the pending phone value. A direct confirmed phone update means
    // Auth did not enforce phone_change OTP for this project and must be rejected.
    const previousPhone = profile?.phone || auth.user.phone || "";
    const { error: rollbackError } = await admin.auth.admin.updateUserById(
      auth.user.id,
      { phone: previousPhone },
    );

    if (rollbackError) {
      console.error("[profileSettings] Could not roll back unverified phone change:", rollbackError.message);
      return {
        error: "Phone verification was not enforced and the previous phone could not be restored. The number reservation will expire automatically; please contact support before making further profile changes.",
      };
    }

    await admin.rpc("release_auth_phone_change", {
      p_user_id: auth.user.id,
      p_phone_number: normalizedPhone,
    });

    return {
      error: "Phone verification is not enabled for this project. Enable Supabase Phone confirmations and configure an SMS provider before changing account phone numbers.",
    };
  }

}


export async function verifySensitivePhoneChange(
  phoneInput: string,
  tokenInput: string,
): Promise<{ success: boolean; error?: string }> {
  const phone = typeof phoneInput === "string"
    ? phoneInput.replace(/[^\d+]/g, "")
    : "";
  const token = typeof tokenInput === "string" ? tokenInput.trim() : "";

  if (!/^\+?[1-9]\d{6,14}$/.test(phone) || !/^\d{6}$/.test(token)) {
    return { success: false, error: "Enter the six-digit SMS code sent to your new phone number." };
  }

  const auth = await getAuthenticatedUserSession();
  if (!auth.ok) return { success: false, error: "Not authenticated." };

  const state = await readGateState(auth.user.id, auth.user.email || "");
  if (state.unavailable) {
    return { success: false, error: "Security verification is temporarily unavailable." };
  }
  if (state.lockedUntil) {
    return { success: false, error: "Phone editing is locked for 30 minutes." };
  }
  if (!(await hasValidGateCookie(auth.user.id, "phone"))) {
    return { success: false, error: "Confirm your password again before verifying this phone number." };
  }

  const { data, error } = await auth.supabase.auth.verifyOtp({
    phone,
    token,
    type: "phone_change",
  });

  if (error || !data.user || data.user.id !== auth.user.id) {
    return { success: false, error: error?.message || "Phone verification failed." };
  }

  if (data.user.phone !== phone || !data.user.phone_confirmed_at) {
    return { success: false, error: "Supabase has not confirmed this phone number yet." };
  }

  const { error: profileError } = await auth.supabase
    .from("users")
    .update({ phone })
    .eq("id", auth.user.id);

  if (profileError) {
    return { success: false, error: "Phone verified, but the profile could not be synchronized. Please retry or contact support." };
  }

  const admin = getAdminClient();
  if (admin) {
    const { error: releaseError } = await admin.rpc("release_auth_phone_change", {
      p_user_id: auth.user.id,
      p_phone_number: phone,
    });
    if (releaseError) {
      // The reservation expires automatically; don't report OTP success as failure.
      console.error("[profileSettings] Could not release phone reservation:", releaseError.message);
    }
  }

  await clearGateCookie();
  revalidatePath("/account");
  revalidatePath("/account/profile");
  revalidatePath("/account/settings");
  revalidatePath("/checkout");
  return { success: true };
}
