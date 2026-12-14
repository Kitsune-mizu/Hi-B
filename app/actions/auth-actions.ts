"use server";

import { headers } from "next/headers";
import { extractClientIpFromHeaders, enrichUserAgentWithClientHints, parseSessionDevice } from "@/lib/account/session-device";
import { bindAdminDeviceOnLogin, createAdminDevicePasskeyIntent } from "@/lib/account/admin-device-binding";

import { sanitizeLogData } from "@/lib/errors/error-logger";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/server";
import { USER_ROLES } from "@/lib/constants";
import { createLoggedSupabaseClient } from "@/lib/supabase/logger";
import { logAuthActivity } from "@/app/actions/auth-validation";
import { cookies } from "next/headers";
import { verifyRecoveryCookieValue } from "@/lib/recovery-cookie";
import { getSafeRedirectPath } from "@/lib/helpers/auth-redirect";

const RECOVERY_COOKIE = "hibi_password_recovery";
const RECOVERY_RETURN_TO_COOKIE = "hibi_password_recovery_return_to";

export type AuthResult = {
  success: boolean;
  error?: string;
  redirectTo?: string;
  details?: Record<string, unknown>;
};

export type PasswordChangeResult = {
  success: boolean;
  error?: string;
  returnTo?: string;
};

function isTransientNetworkAuthError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const errObj = error as {
    message?: unknown;
    code?: unknown;
    cause?: { code?: unknown; message?: unknown };
  };
  const msg = typeof errObj.message === "string" ? errObj.message.toLowerCase() : "";
  const code = typeof errObj.code === "string" ? errObj.code : "";
  const causeCode = typeof errObj.cause?.code === "string" ? errObj.cause.code : "";
  return (
    msg.includes("fetch failed") ||
    msg.includes("timeout") ||
    msg.includes("econnreset") ||
    msg.includes("econnrefused") ||
    code === "UND_ERR_CONNECT_TIMEOUT" ||
    causeCode === "UND_ERR_CONNECT_TIMEOUT"
  );
}

function logAuthError(context: string, error: unknown, additionalData?: Record<string, unknown>) {
  const errObj = error as { message?: string; code?: string } | null;
  const msg = errObj?.message ?? "";
  const code = errObj?.code ?? "";

  if (
    msg === "Auth session missing!" ||
    msg === "Admin accessing customer login" ||
    msg === "Non-admin accessing admin panel" ||
    msg === "Email not verified" ||
    msg.includes("Invalid login credentials") ||
    msg.includes("Email not confirmed") ||
    msg.includes("Refresh Token Not Found") ||
    msg.includes("Invalid Refresh Token") ||
    code === "refresh_token_not_found" ||
    isTransientNetworkAuthError(error)
  ) {
    return;
  }

  const safeMessage = typeof msg === "string" ? sanitizeLogData(msg) : undefined;
  const safeAdditional = additionalData
    ? (sanitizeLogData(additionalData) as Record<string, unknown>)
    : undefined;

  console.error(`[AuthError][${context}]`, {
    message: safeMessage,
    code: errObj?.code,
    additionalData: safeAdditional,
  });
}

async function getVerifiedRecoveryUser() {
  const cookieStore = await cookies();
  const recoveryCookie = cookieStore.get(RECOVERY_COOKIE)?.value;

  if (!recoveryCookie) {
    return { valid: false as const, cookieStore };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user || !verifyRecoveryCookieValue(recoveryCookie, user.id)) {
    cookieStore.delete(RECOVERY_COOKIE);
    return { valid: false as const, cookieStore };
  }

  return { valid: true as const, user, supabase, cookieStore };
}

export async function signInUser(
  email: string,
  password: string,
  context: "customer" | "admin",
): Promise<AuthResult> {
  try {
    if (!email || !password) {
      return {
        success: false,
        error: "Email and password are required",
        details: { missingFields: { email: !email, password: !password } },
      };
    }

    const normalizedEmail = email.toLowerCase().trim();
    const supabase = await createClient();

    if (!supabase) {
      logAuthError("signInUser", new Error("Supabase client not initialized"), { context });
      return {
        success: false,
        error: "Authentication service unavailable. Please try again later.",
      };
    }

    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password,
    });

    if (authError) {
      logAuthError("signInUser", authError, {
        email: normalizedEmail,
        context,
        errorType: "auth_error",
      });

      if (authError.message?.includes("Invalid login credentials")) {
        return {
          success: false,
          error: "Invalid email or password",
          details: { errorType: "invalid_credentials" },
        };
      }

      if (authError.message?.includes("Email not confirmed")) {
        return {
          success: false,
          error: "Please verify your email first",
          details: { errorType: "email_not_confirmed" },
        };
      }

      return {
        success: false,
        error: "Authentication failed",
        details: { errorType: "auth_failed" },
      };
    }

    if (!authData.user) {
      logAuthError("signInUser", new Error("No user data returned"), { context });
      return {
        success: false,
        error: "Authentication failed - no user data",
        details: { errorType: "no_user_data" },
      };
    }

    const adminSupabase = createAdminClient();
    if (!adminSupabase) {
      logAuthError("signInUser", new Error("Admin client not initialized"), { context });
      await supabase.auth.signOut({ scope: "local" });
      return {
        success: false,
        error: "Service configuration error",
        details: { errorType: "admin_client_error" },
      };
    }

    const freshUser = authData.user;

    const isEmailVerified =
      freshUser.email_confirmed_at !== null && freshUser.email_confirmed_at !== undefined;

    if (!isEmailVerified) {
      logAuthError("signInUser", new Error("Email not verified"), {
        email: freshUser.email,
        email_confirmed_at: freshUser.email_confirmed_at,
        userId: freshUser.id,
        context,
      });

      await supabase.auth.signOut({ scope: "local" });

      return {
        success: false,
        error: "Please verify your email address to continue. Check your inbox for the verification link.",
        redirectTo: `/auth/verify-email?email=${encodeURIComponent(freshUser.email || "")}`,
        details: { errorType: "email_not_verified", email: freshUser.email },
      };
    }

    try {
      const { data: userProfile, error: profileError } = await adminSupabase
        .from("users")
        .select("role, device_link_required")
        .eq("id", authData.user.id)
        .single();

      if (profileError) {
        logAuthError("signInUser", profileError, {
          userId: authData.user.id,
          context,
          errorType: "profile_query_error",
        });

        await supabase.auth.signOut({ scope: "local" });

        if (profileError.code === "PGRST116") {
          return {
            success: false,
            error: "User profile not found. Please sign up first.",
            details: { errorType: "profile_not_found" },
          };
        }

        return {
          success: false,
          error: "Failed to verify user profile",
          details: { errorType: "profile_verification_failed" },
        };
      }

      if (!userProfile) {
        logAuthError("signInUser", new Error("User profile is null"), {
          userId: authData.user.id,
          context,
        });
        await supabase.auth.signOut({ scope: "local" });
        return {
          success: false,
          error: "User profile not found",
          details: { errorType: "profile_null" },
        };
      }

      const loginHeaderStore = await headers();
      const loginClientIp = extractClientIpFromHeaders(loginHeaderStore);
      const loginUserAgent = enrichUserAgentWithClientHints(
        loginHeaderStore.get("user-agent") || "",
        loginHeaderStore,
      );

      adminSupabase
        .from("login_history")
        .insert({
          user_id: authData.user.id,
          ip_address: loginClientIp,
          user_agent: loginUserAgent || null,
        })
        .then(({ error: historyError }) => {
          if (historyError) {
            console.error("[LOGIN_HISTORY_ERROR]", historyError);
          }
        });

      if (context === "customer") {
        if (userProfile.role === USER_ROLES.ADMIN) {
          logAuthError("signInUser", new Error("Admin accessing customer login"), {
            email: authData.user.email,
            role: userProfile.role,
          });
          await supabase.auth.signOut({ scope: "local" });
          return {
            success: false,
            error: "Admin accounts must use the admin panel.",
            redirectTo: "/panel/login",
            details: { errorType: "admin_customer_login" },
          };
        }

        if (userProfile.role === USER_ROLES.CUSTOMER) {
          const { error: sessionLimitError } = await supabase.auth.signOut({
            scope: "others",
          });

          if (sessionLimitError) {
            logAuthError("signInUser", sessionLimitError, {
              userId: authData.user.id,
              context,
              errorType: "customer_session_limit_failed",
            });
            await supabase.auth.signOut({ scope: "local" });
            return {
              success: false,
              error:
                "Could not secure your account on this device. Please try signing in again.",
              details: { errorType: "customer_session_limit_failed" },
            };
          }

          const { error: sessionAuditError } = await adminSupabase
            .from("auth_logs")
            .insert({
              user_id: authData.user.id,
              email: authData.user.email ?? null,
              activity_type: "session_revoke_others",
              metadata: {
                role: USER_ROLES.CUSTOMER,
                scope: "others",
                reason: "new_customer_login",
              },
            });

          if (sessionAuditError) {
            console.error("[CUSTOMER_SESSION_LIMIT_AUDIT_ERROR]", sessionAuditError);
          }
        }

        return {
          success: true,
          redirectTo: "/",
          details: { user: { role: userProfile.role, email: authData.user.email } },
        };
      }

      if (userProfile.role !== USER_ROLES.ADMIN) {
        logAuthError("signInUser", new Error("Non-admin accessing admin panel"), {
          email: authData.user.email,
          role: userProfile.role,
          context,
        });
        await supabase.auth.signOut({ scope: "local" });
        return {
          success: false,
          error: "Only admin accounts may access the admin panel.",
          redirectTo: "/auth/login",
          details: { errorType: "non_admin_access", userRole: userProfile.role },
        };
      }

      if (userProfile.device_link_required !== false) {
        // The HttpOnly cookie is the fast path. When it is absent, a platform
        // passkey verifies the same device before the binding is restored. Browser
        // and OS labels remain telemetry; they are never treated as device proof.
        const parsedAdminDevice = parseSessionDevice(loginUserAgent, loginHeaderStore);
        const deviceBinding = await bindAdminDeviceOnLogin(
          adminSupabase,
          supabase,
          authData.user.id,
          parsedAdminDevice,
        );
  
        if (!deviceBinding.success) {
          if (deviceBinding.reason === "device_verification_required" && deviceBinding.passkeyCredentialId) {
            await createAdminDevicePasskeyIntent(authData.user.id);
            await adminSupabase.from("auth_logs").insert({
              user_id: authData.user.id,
              email: authData.user.email ?? normalizedEmail,
              activity_type: "admin_device_passkey_challenge_started",
              metadata: {
                role: USER_ROLES.ADMIN,
                deviceLabel: parsedAdminDevice.label,
                deviceType: parsedAdminDevice.deviceType,
                browser: parsedAdminDevice.browser,
                os: parsedAdminDevice.os,
              },
            });

            return {
              success: false,
              error: "Verify this device with its registered Windows Hello, Touch ID, or built-in device security.",
              details: {
                errorType: "admin_device_passkey_required",
                passkeyCredentialId: deviceBinding.passkeyCredentialId,
                userId: authData.user.id,
              },
            };
          }

          await adminSupabase.from("auth_logs").insert({
            user_id: authData.user.id,
            email: authData.user.email ?? normalizedEmail,
            activity_type: "admin_device_login_blocked",
            metadata: {
              role: USER_ROLES.ADMIN,
              reason: deviceBinding.reason,
              deviceLabel: parsedAdminDevice.label,
              deviceType: parsedAdminDevice.deviceType,
              browser: parsedAdminDevice.browser,
              os: parsedAdminDevice.os,
            },
          });

          await supabase.auth.signOut({ scope: "local" });
          return {
            success: false,
            error:
              deviceBinding.reason === "device_recovery_required" || deviceBinding.reason === "already_linked"
                ? "This device has not registered its platform security key yet. Sign in from the currently linked browser, register Device Passkey in Admin Settings, then try this browser again."
                : "The device security service is temporarily unavailable. Please try again later.",
            details: {
              errorType:
                deviceBinding.reason === "device_recovery_required" || deviceBinding.reason === "already_linked"
                  ? "admin_device_mismatch"
                  : "admin_device_service_unavailable",
            },
          };
        }
  
        await adminSupabase.from("auth_logs").insert({
          user_id: authData.user.id,
          email: authData.user.email ?? normalizedEmail,
          activity_type: "admin_device_login_allowed",
          metadata: {
            role: USER_ROLES.ADMIN,
            deviceLabel: parsedAdminDevice.label,
            deviceType: parsedAdminDevice.deviceType,
            browser: parsedAdminDevice.browser,
            os: parsedAdminDevice.os,
            linkedAt: deviceBinding.status.linkedAt,
          },
        });
  
      }

      return {
        success: true,
        redirectTo: "/admin/dashboard",
        details: {
          user: { role: userProfile.role, email: authData.user.email },
        },
      };
    } catch (dbError) {
      logAuthError("signInUser", dbError, {
        userId: authData.user.id,
        context,
        errorType: "database_query_exception",
      });
      await supabase.auth.signOut({ scope: "local" });
      return {
        success: false,
        error: "Database error during profile verification",
        details: { errorType: "database_exception" },
      };
    }
  } catch (error) {
    logAuthError("signInUser", error, { context, errorType: "unexpected_error" });
    return {
      success: false,
      error: "An unexpected error occurred during login",
      details: { errorType: "unexpected_exception" },
    };
  }
}

export async function checkVerificationStatus(email: string): Promise<{
  verified: boolean;
  error?: string;
}> {
  try {
    if (!email) return { verified: false, error: "Email is required" };

    const normalizedEmail = email.trim().toLowerCase();

    const adminSupabase = createLoggedSupabaseClient(
      createAdminClient(),
      "checkVerificationStatus",
    );
    if (!adminSupabase) return { verified: false, error: "Database configuration error" };

    const { data: users, error: usersError } = await adminSupabase.auth.admin.listUsers();
    if (usersError) return { verified: false, error: "Failed to check verification status" };

    const user = users.users.find((u: { id: string; email?: string; email_confirmed_at?: string | null }) => u.email?.toLowerCase() === normalizedEmail);
    if (!user) {
      return { verified: false, error: "Verification pending" };
    }

    const isVerified = !!user.email_confirmed_at;

    if (isVerified) {
      await logAuthActivity(normalizedEmail, "verification_success", {
        userId: user.id,
        verifiedAt: user.email_confirmed_at,
      });
    }

    return { verified: isVerified };
  } catch (error) {
    console.error("[CHECK_VERIFICATION] Error:", error);
    return { verified: false, error: "Verification check failed" };
  }
}

export async function signUpUser(
  email: string,
  password: string,
  name: string,
  requestedReturnTo?: string | null,
): Promise<AuthResult> {
  try {
    const normalizedEmail = email?.toLowerCase().trim() || "";
    const safeReturnTo = getSafeRedirectPath(requestedReturnTo, "/");
    const trimmedName = name?.trim() || "";

    if (!normalizedEmail || !password || !trimmedName) {
      return {
        success: false,
        error: "Email, password, and name are required",
      };
    }

    if (password.length < 8) {
      return {
        success: false,
        error: "Password must be at least 8 characters",
      };
    }

    const adminSupabase = createAdminClient();
    if (!adminSupabase) {
      return {
        success: false,
        error: "System configuration error. Please try again.",
      };
    }

    const { data: deletionReservation, error: reservationError } =
      await adminSupabase
        .from("customer_account_deletion_audit")
        .select("id")
        .eq("normalized_email", normalizedEmail)
        .in("status", ["pending", "completed"])
        .limit(1)
        .maybeSingle();

    if (reservationError) {
      logAuthError("signUpUser", reservationError, {
        email: normalizedEmail,
        errorType: "deletion_reservation_lookup_failed",
      });
      return {
        success: false,
        error: "Account registration service is temporarily unavailable. Please try again.",
        details: { errorType: "deletion_reservation_lookup_failed" },
      };
    }

    if (deletionReservation) {
      return {
        success: false,
        error: "This email belongs to a deleted customer account and cannot be registered again.",
        details: { errorType: "deleted_email_reserved" },
      };
    }

    const { data, error } = await adminSupabase.auth.admin.createUser({
      email: normalizedEmail,
      password,
      email_confirm: false,
      user_metadata: { name: trimmedName },
    });

    if (error) {
      logAuthError("signUpUser", error, {
        email: normalizedEmail,
        errorType: "signup_error",
      });

      if (
        error.message?.includes("CUSTOMER_DELETED_EMAIL_RESERVED")
      ) {
        return {
          success: false,
          error: "This email belongs to a deleted customer account and cannot be registered again.",
          details: { errorType: "deleted_email_reserved" },
        };
      }

      return {
        success: false,
        error: error.message || "Signup failed",
        details: { errorType: "signup_failed" },
      };
    }

    if (!data.user) {
      logAuthError("signUpUser", new Error("No user data returned"), { email: normalizedEmail });
      return {
        success: false,
        error: "Signup failed - no user data",
        details: { errorType: "no_user_data" },
      };
    }

    const userEmail = data.user.email ?? normalizedEmail;

    try {
      const { error: deleteExistingError } = await adminSupabase
        .from("users")
        .delete()
        .eq("email", userEmail.toLowerCase());

      if (deleteExistingError) {
        console.warn("[signUpUser] Warning deleting existing profile:", deleteExistingError.message);
      }
    } catch (err) {
      console.warn("[signUpUser] Warning during existing profile cleanup:", err);
    }

    const { error: profileError } = await adminSupabase.from("users").insert({
      id: data.user.id,
      name: trimmedName,
      email: userEmail,
      role: 'customer',
    });

    if (profileError) {
      logAuthError("signUpUser", profileError, {
        email: normalizedEmail,
        errorType: "profile_creation_error",
      });
      await adminSupabase.auth.admin.deleteUser(data.user.id);
      return {
        success: false,
        error: "Failed to create user profile",
        details: { errorType: "profile_creation_failed" },
      };
    }

    await adminSupabase
      .from("notification_settings")
      .insert({
        user_id: data.user.id,
      })
      .then(({ error: nsError }) => {
        if (nsError) {
          console.error("[SIGNUP] Failed to create notification settings:", nsError);
        }
      });

    await logAuthActivity(userEmail, "verification_attempt", {
      userId: data.user.id,
    });

    try {
      const supabase = await createClient();
      const origin = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

      const callbackUrl = new URL("/auth/callback", origin);
      callbackUrl.searchParams.set("email", userEmail);
      if (safeReturnTo !== "/") {
        callbackUrl.searchParams.set("returnTo", safeReturnTo);
      }

      const { error: resendError } = await supabase.auth.resend({
        type: "signup",
        email: userEmail,
        options: {
          emailRedirectTo: callbackUrl.toString(),
        },
      });

      if (resendError) {
        console.error("[signUpUser] resend error", resendError);
      }
    } catch (resendErr) {
      console.error("[signUpUser] resend unexpected error", resendErr);
    }

    return {
      success: true,
      redirectTo: safeReturnTo === "/"
        ? `/auth/verify-email?email=${encodeURIComponent(userEmail)}`
        : `/auth/verify-email?email=${encodeURIComponent(userEmail)}&redirectTo=${encodeURIComponent(safeReturnTo)}`,
      details: {
        user: { id: data.user.id, email: userEmail, emailConfirmed: false },
      },
    };
  } catch (error) {
    logAuthError("signUpUser", error, { errorType: "unexpected_error" });
    return {
      success: false,
      error: "An unexpected error occurred during signup",
      details: { errorType: "unexpected_exception" },
    };
  }
}

async function recordPasswordChangeHistory(userId: string): Promise<void> {
  const adminSupabase = createAdminClient();
  if (!adminSupabase) return;

  const { error: historyError } = await adminSupabase.from("password_history").insert({
    user_id: userId,
  });

  if (historyError) {
    console.error("[PASSWORD_HISTORY_ERROR]", historyError);
  }
}

export async function changePassword(
  currentPassword: string,
  newPassword: string,
): Promise<PasswordChangeResult> {
  try {
    if (!currentPassword) {
      return {
        success: false,
        error: "Current password is required.",
      };
    }

    if (!newPassword || newPassword.length < 8) {
      return {
        success: false,
        error: "New password must be at least 8 characters long.",
      };
    }

    if (currentPassword === newPassword) {
      return {
        success: false,
        error: "New password must be different from current password.",
      };
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return {
        success: false,
        error: "User not authenticated.",
      };
    }

    const { error: updateError } = await supabase.auth.updateUser({
      password: newPassword,
      current_password: currentPassword,
    });

    if (updateError) {
      console.error("[changePassword] Update failed:", updateError.message);
      return {
        success: false,
        error: updateError.message,
      };
    }

    await recordPasswordChangeHistory(user.id);
    return { success: true };
  } catch (error) {
    console.error("[changePassword] Unexpected error:", error);
    return {
      success: false,
      error: "An unexpected error occurred.",
    };
  }
}

export async function resetPasswordAfterRecovery(
  newPassword: string,
): Promise<PasswordChangeResult> {
  try {
    if (!newPassword || newPassword.length < 8) {
      return {
        success: false,
        error: "Password must be at least 8 characters long",
      };
    }

    const recoverySession = await getVerifiedRecoveryUser();
    if (!recoverySession.valid) {
      return {
        success: false,
        error: "Invalid or expired recovery session. Please request a new reset link.",
      };
    }

    const { user, supabase, cookieStore } = recoverySession;
    const requestedReturnTo = getSafeRedirectPath(
      cookieStore.get(RECOVERY_RETURN_TO_COOKIE)?.value,
      "/auth/login",
    );
    const returnTo = requestedReturnTo.startsWith("/auth/")
      ? "/auth/login"
      : requestedReturnTo;

    const { error: updateError } = await supabase.auth.updateUser({
      password: newPassword,
    });

    if (updateError) {
      return {
        success: false,
        error: updateError.message || "Failed to reset password",
      };
    }

    await recordPasswordChangeHistory(user.id);
    cookieStore.delete(RECOVERY_COOKIE);
    cookieStore.delete(RECOVERY_RETURN_TO_COOKIE);

    const { error: signOutError } = await supabase.auth.signOut({
      scope: "local",
    });

    if (signOutError) {
      console.error("[RESET_PASSWORD_SIGNOUT_ERROR]", signOutError);
    }

    return { success: true, returnTo };
  } catch (error) {
    console.error("[resetPasswordAfterRecovery] Unexpected error:", error);
    return {
      success: false,
      error: "An unexpected error occurred while resetting your password.",
    };
  }
}

export async function checkPasswordRecoverySession(): Promise<{
  valid: boolean;
  returnTo: string;
}> {
  try {
    const recoverySession = await getVerifiedRecoveryUser();
    const requestedReturnTo = getSafeRedirectPath(
      recoverySession.cookieStore.get(RECOVERY_RETURN_TO_COOKIE)?.value,
      "/auth/login",
    );
    const returnTo = requestedReturnTo.startsWith("/auth/")
      ? "/auth/login"
      : requestedReturnTo;
    return { valid: recoverySession.valid, returnTo };
  } catch (error) {
    console.error("[checkPasswordRecoverySession]", error);
    return { valid: false, returnTo: "/auth/login" };
  }
}


