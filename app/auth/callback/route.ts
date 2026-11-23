import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { logAuthActivity } from "@/app/actions/auth-validation";
import { createRecoveryCookieValue } from "@/lib/recovery-cookie";

const RECOVERY_COOKIE = "hibi_password_recovery";

function buildVerifyErrorRedirect(
  origin: string,
  errorCode: string,
  description: string,
  emailParam: string,
) {
  const errorUrl = new URL(`${origin}/auth/verify-email`);
  errorUrl.searchParams.set("error", errorCode);
  errorUrl.searchParams.set("error_description", description);
  if (emailParam && emailParam !== "unknown") {
    errorUrl.searchParams.set("email", emailParam);
  }
  return NextResponse.redirect(errorUrl.toString());
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");
  const next = searchParams.get("next") ?? "/";
  const emailParam = searchParams.get("email") || "unknown";

  const supabase = await createClient();

  if (tokenHash && type === "recovery") {
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: "recovery",
    });

    if (error || !data.user || !data.session) {
      console.error("[CALLBACK] Recovery verification failed:", error?.message);
      const response = NextResponse.redirect(
        new URL("/auth/forgot-password?error=invalid_recovery_link", origin),
      );
      response.cookies.delete(RECOVERY_COOKIE);
      return response;
    }

    const response = NextResponse.redirect(new URL("/auth/reset-password", origin));
    response.cookies.set(RECOVERY_COOKIE, createRecoveryCookieValue(data.user.id), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 600,
    });
    return response;
  }

  if (tokenHash && type === "email") {
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: "email",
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
        );
      }

      if (errorType === "token_expired") {
        return buildVerifyErrorRedirect(
          origin,
          "expired",
          "Verification link expired (more than 5 minutes). Please sign up again.",
          emailParam,
        );
      }

      if (errorType === "invalid_token") {
        return buildVerifyErrorRedirect(
          origin,
          "invalid_token",
          "The verification link is invalid or malformed. Please request a new verification email.",
          emailParam,
        );
      }

      if (errorType === "token_already_used") {
        return buildVerifyErrorRedirect(
          origin,
          "token_used",
          "This verification link has already been used. Please log in.",
          emailParam,
        );
      }

      return buildVerifyErrorRedirect(
        origin,
        "verification_failed",
        "Email verification failed. Please try again.",
        emailParam,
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
      );
    }

    await logAuthActivity(data.user.email || "", "verification_success", {
      userId: data.user.id,
      verifiedAt: data.user.email_confirmed_at,
      verificationMethod: "token_hash",
    });

    return NextResponse.redirect(`${origin}/auth/login?verified=true`);
  }

  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (error || !data?.user) {
      await logAuthActivity(emailParam, "verification_failure", {
        reason: error ? "code_exchange_failed" : "no_user_data_code",
        verificationMethod: "code",
      });

      return buildVerifyErrorRedirect(
        origin,
        "verification_failed",
        "Verification link is invalid or expired.",
        emailParam,
      );
    }

    if (next === "/auth/reset-password") {
      await supabase.auth.signOut({ scope: "local" });
      return NextResponse.redirect(
        new URL("/auth/forgot-password?error=unsupported_recovery_link", origin),
      );
    }

    await logAuthActivity(data.user.email || "", "verification_success", {
      userId: data.user.id,
      verificationMethod: "code",
    });

    return NextResponse.redirect(`${origin}/auth/login?verified=true`);
  }

  return buildVerifyErrorRedirect(
    origin,
    "invalid_request",
    "Missing or invalid verification token.",
    emailParam,
  );
}
