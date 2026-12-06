import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { logAuthActivity } from "@/app/actions/auth-validation";
import { createRecoveryCookieValue } from "@/lib/recovery-cookie";
import { getSafeRedirectPath } from "@/lib/helpers/auth-redirect";

const RECOVERY_COOKIE = "hibi_password_recovery";
const RECOVERY_RETURN_TO_COOKIE = "hibi_password_recovery_return_to";
const RECOVERY_TTL_SECONDS = 10 * 60;

function safeRecoveryReturnTo(raw: string | null): string {
  const safe = getSafeRedirectPath(raw, "/auth/login");
  return safe.startsWith("/auth/") ? "/auth/login" : safe;
}

function buildVerifyErrorRedirect(
  origin: string,
  errorCode: string,
  description: string,
  emailParam: string,
  rawReturnTo: string | null = null,
) {
  const errorUrl = new URL("/auth/verify-email", origin);
  errorUrl.searchParams.set("error", errorCode);
  errorUrl.searchParams.set("error_description", description);
  if (emailParam && emailParam !== "unknown") {
    errorUrl.searchParams.set("email", emailParam);
  }
  const returnTo = getSafeRedirectPath(rawReturnTo, "/");
  if (returnTo !== "/") {
    errorUrl.searchParams.set("redirectTo", returnTo);
  }
  return NextResponse.redirect(errorUrl);
}

function recoveryRedirect(origin: string, userId: string, returnTo: string) {
  const response = NextResponse.redirect(new URL("/auth/reset-password", origin));
  const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    maxAge: RECOVERY_TTL_SECONDS,
  };

  response.cookies.set(RECOVERY_COOKIE, createRecoveryCookieValue(userId), {
    ...cookieOptions,
    path: "/",
  });
  response.cookies.set(RECOVERY_RETURN_TO_COOKIE, returnTo, {
    ...cookieOptions,
    path: "/",
  });
  return response;
}

async function syncVerifiedEmail(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  email: string | null | undefined,
) {
  if (!email) return false;

  const { error } = await supabase
    .from("users")
    .update({ email: email.toLowerCase() })
    .eq("id", userId);

  if (error) {
    console.error("[CALLBACK] Failed to synchronize verified email:", error.message);
    return false;
  }

  revalidatePath("/account");
  revalidatePath("/account/profile");
  revalidatePath("/account/settings");
  return true;
}

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const { searchParams, origin } = requestUrl;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");
  const next = getSafeRedirectPath(searchParams.get("next"), "/");
  const returnTo = safeRecoveryReturnTo(searchParams.get("returnTo"));
  const emailParam = searchParams.get("email") || "unknown";

  const supabase = await createClient();

  if (tokenHash && type === "recovery") {
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: "recovery",
    });

    if (error || !data.user || !data.session) {
      console.error("[CALLBACK] Recovery verification failed:", error?.message);
      const errorUrl = new URL("/auth/forgot-password", origin);
      errorUrl.searchParams.set("error", "invalid_recovery_link");
      errorUrl.searchParams.set("returnTo", returnTo);
      const response = NextResponse.redirect(errorUrl);
      response.cookies.delete(RECOVERY_COOKIE);
      response.cookies.delete(RECOVERY_RETURN_TO_COOKIE);
      return response;
    }

    return recoveryRedirect(origin, data.user.id, returnTo);
  }

  if (tokenHash && type === "email_change") {
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: "email_change",
    });

    if (error || !data.user) {
      console.error("[CALLBACK] Email change verification failed:", error?.message);
      return NextResponse.redirect(
        new URL("/account/profile?emailChangeResult=failed", origin),
      );
    }

    const synced = await syncVerifiedEmail(supabase, data.user.id, data.user.email);
    return NextResponse.redirect(
      new URL(
        synced
          ? "/account/profile?emailChangeResult=verified"
          : "/account/profile?emailChangeResult=sync_failed",
        origin,
      ),
    );
  }

  if (tokenHash && (type === "signup" || type === "email")) {
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type,
    });

    if (error) {
      const errMsg = (error.message || "").toLowerCase();
      let errorType = "unknown_error";

      if (
        errMsg.includes("pkce") ||
        errMsg.includes("code verifier") ||
        errMsg.includes("code_verifier")
      ) {
        errorType = "pkce_error";
      } else if (errMsg.includes("invalid") || errMsg.includes("malformed")) {
        errorType = "invalid_token";
      } else if (errMsg.includes("expired")) {
        errorType = "token_expired";
      } else if (errMsg.includes("used")) {
        errorType = "token_already_used";
      }

      await logAuthActivity(emailParam, "verification_failure", {
        reason: errorType,
        errorCode: error.code,
      });

      if (errorType === "pkce_error") {
        return buildVerifyErrorRedirect(
          origin,
          "cross_device_error",
          "Verification failed: link was opened on a different device. Please open the link in the original browser or request a new verification email.",
          emailParam,
          searchParams.get("returnTo"),
        );
      }

      if (errorType === "token_expired") {
        return buildVerifyErrorRedirect(
          origin,
          "expired",
          "Verification link expired. Please request a new verification email.",
          emailParam,
          searchParams.get("returnTo"),
        );
      }

      if (errorType === "invalid_token") {
        return buildVerifyErrorRedirect(
          origin,
          "invalid_token",
          "The verification link is invalid or malformed. Please request a new verification email.",
          emailParam,
          searchParams.get("returnTo"),
        );
      }

      if (errorType === "token_already_used") {
        return buildVerifyErrorRedirect(
          origin,
          "token_used",
          "This verification link has already been used. Please log in.",
          emailParam,
          searchParams.get("returnTo"),
        );
      }

      return buildVerifyErrorRedirect(
        origin,
        "verification_failed",
        "Email verification failed. Please try again.",
        emailParam,
        searchParams.get("returnTo"),
      );
    }

    if (!data?.user) {
      await logAuthActivity(emailParam, "verification_failure", {
        reason: "no_user_data",
      });
      return buildVerifyErrorRedirect(
        origin,
        "invalid_request",
        "No user data returned from verification.",
        emailParam,
        searchParams.get("returnTo"),
      );
    }

    await logAuthActivity(data.user.email || "", "verification_success", {
      userId: data.user.id,
      verifiedAt: data.user.email_confirmed_at,
      verificationMethod: "token_hash",
    });

    const loginUrl = new URL("/auth/login", origin);
    loginUrl.searchParams.set("verified", "true");
    const verificationReturnTo = getSafeRedirectPath(
      searchParams.get("returnTo"),
      "/",
    );
    if (verificationReturnTo !== "/") {
      loginUrl.searchParams.set("redirect", verificationReturnTo);
    }
    return NextResponse.redirect(loginUrl);
  }

  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (error || !data?.user) {
      await logAuthActivity(emailParam, "verification_failure", {
        reason: error ? "code_exchange_failed" : "no_user_data_code",
        verificationMethod: "code",
      });

      if (next === "/auth/reset-password") {
        const errorUrl = new URL("/auth/forgot-password", origin);
        errorUrl.searchParams.set("error", "invalid_recovery_link");
        errorUrl.searchParams.set("returnTo", returnTo);
        return NextResponse.redirect(errorUrl);
      }

      return buildVerifyErrorRedirect(
        origin,
        "verification_failed",
        "Verification link is invalid or expired.",
        emailParam,
        searchParams.get("returnTo"),
      );
    }

    // PKCE password-recovery links must retain the recovery session so the
    // password-reset action can verify the signed recovery cookie and update
    // the password. Signing out here invalidates the recovery flow.
    if (next === "/auth/reset-password") {
      return recoveryRedirect(origin, data.user.id, returnTo);
    }

    if (type === "email_change") {
      const synced = await syncVerifiedEmail(supabase, data.user.id, data.user.email);
      return NextResponse.redirect(
        new URL(
          synced
            ? "/account/profile?emailChangeResult=verified"
            : "/account/profile?emailChangeResult=sync_failed",
          origin,
        ),
      );
    }

    await logAuthActivity(data.user.email || "", "verification_success", {
      userId: data.user.id,
      verificationMethod: "code",
    });

    const loginUrl = new URL("/auth/login", origin);
    loginUrl.searchParams.set("verified", "true");
    const verificationReturnTo = getSafeRedirectPath(
      searchParams.get("returnTo"),
      "/",
    );
    if (verificationReturnTo !== "/") {
      loginUrl.searchParams.set("redirect", verificationReturnTo);
    }
    return NextResponse.redirect(loginUrl);
  }

  return buildVerifyErrorRedirect(
    origin,
    "invalid_request",
    "Missing or invalid verification token.",
    emailParam,
  );
}
