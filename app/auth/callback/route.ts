import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { logAuthActivity } from "@/app/actions/auth-validation";
import { createRecoveryCookieValue } from "@/lib/recovery-cookie";

/**
 * Helper function to check if a user's email is actually verified in Supabase
 */
async function checkUserVerificationStatus(email: string) {
  try {
    const { createAdminClient } = await import("@/lib/supabase/admin");
    const adminSupabase = createAdminClient();
    
    if (!adminSupabase) {
      console.log("[CALLBACK] Admin client unavailable for status check");
      return null;
    }

    const { data: users, error } = await adminSupabase.auth.admin.listUsers();
    if (error) {
      console.log("[CALLBACK] Error fetching users:", error.message);
      return null;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = users.users.find((u: any) => u.email?.toLowerCase() === normalizedEmail);
    
    if (!user) {
      console.log("[CALLBACK] User not found during verification check:", normalizedEmail);
      return null;
    }

    console.log("[CALLBACK] User verification status check", {
      email: normalizedEmail,
      emailConfirmedAt: user.email_confirmed_at,
      verified: !!user.email_confirmed_at,
      createdAt: user.created_at,
    });

    return {
      found: true,
      verified: !!user.email_confirmed_at,
      emailConfirmedAt: user.email_confirmed_at,
      userId: user.id,
      createdAt: user.created_at,
      user,
    };
  } catch (err) {
    console.error("[CALLBACK] Error checking verification status:", err);
    return null;
  }
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const token_hash = searchParams.get("token_hash");
  const type = searchParams.get("type");
  const next = searchParams.get("next") ?? "/";
  const emailParam = searchParams.get("email") || "unknown";

  const supabase = await createClient();

  const RECOVERY_COOKIE = "hibi_password_recovery";

  const createRecoveryRedirect = (userId: string) => {
    const response = NextResponse.redirect(
      new URL("/auth/reset-password", origin),
    );

    response.cookies.set(
      RECOVERY_COOKIE,
      createRecoveryCookieValue(userId),
      {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 600,
      },
    );

    return response;
  };

  console.log("[CALLBACK] Verification callback received", {
    hasCode: !!code,
    hasTokenHash: !!token_hash,
    type,
    email: emailParam,
  });

  // Handle password recovery token.
  if (token_hash && type === "recovery") {
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash,
      type: "recovery",
    });

    if (error || !data.user || !data.session) {
      console.error(
        "[CALLBACK] Recovery verification failed:",
        error?.message,
      );

      const response = NextResponse.redirect(
        new URL(
          "/auth/forgot-password?error=invalid_recovery_link",
          origin,
        ),
      );

      response.cookies.delete(RECOVERY_COOKIE);
      return response;
    }

    console.log("[CALLBACK] Password recovery verified:", data.user.id);

    return createRecoveryRedirect(data.user.id);
  }

  // Handle email verification using verifyOtp (doesn't require PKCE storage)
  if (token_hash && type === "email") {
    console.log("[CALLBACK] Processing token_hash verification", {
      type: "email",
    });

    const { data, error } = await supabase.auth.verifyOtp({
      token_hash,
      type: "email",
    });

    console.log("[CALLBACK] verifyOtp result", {
      success: !error,
      error: error?.message,
      errorCode: error?.code,
      hasUserData: !!data?.user,
      userId: data?.user?.id,
      userEmail: data?.user?.email,
      emailConfirmedAt: data?.user?.email_confirmed_at,
    });

    if (error) {
      // If verifyOtp returns an error, check if the user is actually verified in Supabase
      // This handles cases where:
      // - Token was already used but verification succeeded
      // - Verification happened on another device/tab
      // - Token expired but verification was already saved
      
      const errMsg = (error.message || "").toLowerCase();
      let errorType = "unknown_error";

      if (errMsg.includes("pkce") || errMsg.includes("code verifier") || errMsg.includes("code_verifier")) {
        errorType = "pkce_error";
      } else if (errMsg.includes("invalid") || errMsg.includes("malformed")) {
        errorType = "invalid_token";
      } else if (errMsg.includes("expired")) {
        errorType = "token_expired";
      } else if (errMsg.includes("used")) {
        errorType = "token_already_used";
      }

      console.log("[CALLBACK] verifyOtp error details", {
        errorType,
        errorMessage: error.message,
        errorCode: error.code,
        email: emailParam,
      });

      // Check if user is actually verified despite the error
      const statusCheck = await checkUserVerificationStatus(emailParam);

      if (statusCheck && statusCheck.found && statusCheck.verified) {
        // User IS verified in Supabase, treat as success
        console.log("[CALLBACK] Despite verifyOtp error, user is already verified in Supabase", {
          userId: statusCheck.userId,
          email: emailParam,
          emailConfirmedAt: statusCheck.emailConfirmedAt,
          errorType,
        });

        console.log("[CALLBACK] User is already verified, redirecting to login");

        await logAuthActivity(emailParam, "verification_success", {
          userId: statusCheck.userId,
          verifiedAt: statusCheck.emailConfirmedAt,
          verificationMethod: "token_hash",
          detectedViaStatusCheck: true,
        });

        return NextResponse.redirect(`${origin}/auth/login?verified=true`);
      }

      // User is NOT verified, show actual error
      console.log("[CALLBACK] Verification truly failed - user not verified", {
        userFound: statusCheck?.found,
        verified: statusCheck?.verified,
        errorType,
      });

      await logAuthActivity(emailParam, "verification_failure", {
        reason: errorType,
        errorMessage: error.message,
        errorCode: error.code,
      });

      const errorUrl = new URL(`${origin}/auth/verify-email`);

      if (errorType === "pkce_error") {
        errorUrl.searchParams.set("error", "cross_device_error");
        errorUrl.searchParams.set("error_description", "Verification failed: link was opened on a different device. Please open the link in the original browser or request a new verification email.");
      } else if (errorType === "token_expired") {
        errorUrl.searchParams.set("error", "expired");
        errorUrl.searchParams.set("error_description", "Verification link expired (more than 5 minutes). Please sign up again.");
      } else if (errorType === "invalid_token") {
        errorUrl.searchParams.set("error", "invalid_token");
        errorUrl.searchParams.set("error_description", "The verification link is invalid or malformed. Please request a new verification email.");
      } else if (errorType === "token_already_used") {
        errorUrl.searchParams.set("error", "token_used");
        errorUrl.searchParams.set("error_description", "This verification link has already been used. Please log in.");
      } else {
        errorUrl.searchParams.set("error", "verification_failed");
        errorUrl.searchParams.set("error_description", error.message);
      }

      errorUrl.searchParams.set("email", emailParam);
      console.log("[CALLBACK] Redirecting to error page");
      return NextResponse.redirect(errorUrl.toString());
    }

    if (!data?.user) {
      console.error("[CALLBACK] No user data returned from verifyOtp");
      await logAuthActivity(emailParam, "verification_failure", {
        reason: "no_user_data",
        errorMessage: "verifyOtp returned success but no user data",
      });

      const errorUrl = new URL(`${origin}/auth/verify-email`);
      errorUrl.searchParams.set("error", "invalid_request");
      errorUrl.searchParams.set("error_description", "No user data returned from verification");
      errorUrl.searchParams.set("email", emailParam);
      return NextResponse.redirect(errorUrl.toString());
    }

    // Check if email is actually verified in response
    const emailConfirmedAt = data.user.email_confirmed_at;
    console.log("[CALLBACK] Email verification status from response", {
      verified: !!emailConfirmedAt,
      emailConfirmedAt,
    });

    // Verification successful - log it
    console.log("[CALLBACK] Verification successful via token_hash", {
      userId: data.user.id,
      email: data.user.email,
      verifiedAt: emailConfirmedAt,
    });

    await logAuthActivity(data.user.email || "", "verification_success", {
      userId: data.user.id,
      verifiedAt: emailConfirmedAt,
      verificationMethod: "token_hash",
    });

    // After verification, redirect to login with success message
    return NextResponse.redirect(`${origin}/auth/login?verified=true`);
  }

  // Fallback for old code-based verification (for backward compatibility)
  if (code) {
    console.log("[CALLBACK] Processing code-based verification (backward compatibility)", {
      hasCode: true,
    });

    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    console.log("[CALLBACK] exchangeCodeForSession result", {
      success: !error,
      error: error?.message,
      errorCode: error?.code,
      hasUserData: !!data?.user,
    });

    if (error) {
      // Log verification failure
      const errMsg = (error.message || "").toLowerCase();
      let errorType = "code_exchange_failed";

      if (errMsg.includes("pkce") || errMsg.includes("code verifier")) {
        errorType = "pkce_error";
      } else if (errMsg.includes("invalid")) {
        errorType = "invalid_code";
      } else if (errMsg.includes("expired")) {
        errorType = "code_expired";
      }

      console.log("[CALLBACK] Code exchange failed", {
        errorType,
        errorMessage: error.message,
        errorCode: error.code,
      });

      await logAuthActivity(emailParam, "verification_failure", {
        reason: errorType,
        errorMessage: error.message,
        verificationMethod: "code",
      });

      const errorUrl = new URL(`${origin}/auth/verify-email`);
      errorUrl.searchParams.set("error", "verification_failed");
      errorUrl.searchParams.set("error_description", error.message);
      errorUrl.searchParams.set("email", emailParam);

      console.log("[CALLBACK] Redirecting to error (code flow)");
      return NextResponse.redirect(errorUrl.toString());
    }

    if (!data?.user) {
      console.error("[CALLBACK] No user data returned from code exchange");
      await logAuthActivity(emailParam, "verification_failure", {
        reason: "no_user_data_code",
      });

      const errorUrl = new URL(`${origin}/auth/verify-email`);
      errorUrl.searchParams.set("error", "invalid_request");
      errorUrl.searchParams.set("error_description", "No user data returned");
      errorUrl.searchParams.set("email", emailParam);
      return NextResponse.redirect(errorUrl.toString());
    }

    // Recovery must use the explicitly verified recovery token_hash flow.
    if (next === "/auth/reset-password") {
      await supabase.auth.signOut({ scope: "local" });

      return NextResponse.redirect(
        new URL(
          "/auth/forgot-password?error=unsupported_recovery_link",
          origin,
        ),
      );
    }

    // Verification successful
    console.log("[CALLBACK] Code flow - Verification successful", {
      userId: data.user.id,
      email: data.user.email,
    });

    await logAuthActivity(data.user.email || "", "verification_success", {
      userId: data.user.id,
      verificationMethod: "code",
    });

    // After verification, redirect to login with success message
    return NextResponse.redirect(`${origin}/auth/login?verified=true`);
  }

  // Return to error page on failure
  console.log("[CALLBACK] No token_hash or code provided, invalid request");
  // Before treating as a hard invalid_request, check admin status for the provided email.
  // This helps when Supabase returns tokens in the URL fragment (client-side) and the
  // server cannot see them — but the user may already be verified in Supabase.
  if (emailParam && emailParam !== "unknown") {
    try {
      const statusCheck = await checkUserVerificationStatus(emailParam);
      if (statusCheck && statusCheck.found && statusCheck.verified) {
        console.log("[CALLBACK] Final fallback admin check", {
          email: emailParam,
          verified: statusCheck.verified,
        });

        console.log("[CALLBACK] Fallback: user already verified, redirecting to login");
        await logAuthActivity(emailParam, "verification_success", {
          userId: statusCheck.userId,
          verifiedAt: statusCheck.emailConfirmedAt,
          verificationMethod: "fallback_admin_check",
        });

        return NextResponse.redirect(`${origin}/auth/login?verified=true`);
      }
    } catch (err) {
      console.error("[CALLBACK] Error during final fallback admin check:", err);
    }
  }

  return NextResponse.redirect(`${origin}/auth/verify-email?error=invalid_request&email=${encodeURIComponent(emailParam)}`);
}