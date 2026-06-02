import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { logAuthActivity } from "@/app/actions/auth-validation";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const token_hash = searchParams.get("token_hash");
  const type = searchParams.get("type");
  const next = searchParams.get("next") ?? "/";
  const emailParam = searchParams.get("email") || "unknown";

  const supabase = await createClient();

  console.log("[CALLBACK] Verification callback received", {
    hasCode: !!code,
    hasTokenHash: !!token_hash,
    type,
    email: emailParam,
  });

  // Handle email verification using verifyOtp (doesn't require PKCE storage)
  if (token_hash && type === "email") {
    console.log("[CALLBACK] Processing token_hash verification");

    const { data, error } = await supabase.auth.verifyOtp({
      token_hash,
      type: "email",
    });

    console.log("[CALLBACK] verifyOtp result", {
      success: !error,
      error: error?.message,
      hasUserData: !!data?.user,
      userId: data?.user?.id,
      userEmail: data?.user?.email,
      emailConfirmedAt: data?.user?.email_confirmed_at,
    });

    if (error) {
      // Log verification failure with error categorization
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

      console.log("[CALLBACK] Verification failed", {
        errorType,
        errorMessage: error.message,
        email: emailParam,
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
      console.log("[CALLBACK] Redirecting to error page:", errorUrl.toString());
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
    console.log("[CALLBACK] Email verification status", {
      verified: !!emailConfirmedAt,
      emailConfirmedAt,
    });

    // Check 5-minute window for verification
    const createdAt = new Date(data.user.created_at).getTime();
    const now = new Date().getTime();
    const diffMinutes = (now - createdAt) / (1000 * 60);

    console.log("[CALLBACK] Account age check", {
      createdAt: data.user.created_at,
      ageMinutes: diffMinutes.toFixed(2),
      withinWindow: diffMinutes <= 5,
    });

    if (diffMinutes > 5) {
      // Expired - delete user and redirect to error
      console.log("[CALLBACK] Account older than 5 minutes, deleting user");
      const { createAdminClient } = await import("@/lib/supabase/admin");
      const adminSupabase = createAdminClient();
      
      if (!adminSupabase) {
        console.error("[CALLBACK] Admin client not available for deletion");
        const expiredUrl = new URL(`${origin}/auth/verify-email`);
        expiredUrl.searchParams.set("error", "system_error");
        expiredUrl.searchParams.set("error_description", "System configuration error");
        expiredUrl.searchParams.set("email", emailParam);
        return NextResponse.redirect(expiredUrl.toString());
      }

      const { error: deleteError } = await adminSupabase.auth.admin.deleteUser(data.user.id);
      if (deleteError) {
        console.error("[CALLBACK] Error deleting expired user:", deleteError);
      } else {
        console.log("[CALLBACK] Successfully deleted expired user:", data.user.id);
      }

      await supabase.auth.signOut();

      // Log failed verification attempt
      await logAuthActivity(data.user.email || "", "verification_failure", {
        reason: "expired",
        timeInMinutes: diffMinutes,
      });

      const expiredUrl = new URL(`${origin}/auth/verify-email`);
      expiredUrl.searchParams.set("error", "expired");
      expiredUrl.searchParams.set(
        "error_description",
        "Verification link expired (5-minute window exceeded). Please sign up again."
      );
      expiredUrl.searchParams.set("email", emailParam);

      console.log("[CALLBACK] Redirecting to expired page:", expiredUrl.toString());
      return NextResponse.redirect(expiredUrl.toString());
    }

    // Verification successful - log it
    console.log("[CALLBACK] Verification successful, redirecting to login", {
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
    // User needs to sign in with their credentials to establish a session
    const response = NextResponse.redirect(`${origin}/auth/login?verified=true`);
    
    return response;
  }

  // Fallback for old code-based verification (for backward compatibility)
  if (code) {
    console.log("[CALLBACK] Processing code-based verification (backward compatibility)");
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    console.log("[CALLBACK] exchangeCodeForSession result", {
      success: !error,
      error: error?.message,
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

      console.log("[CALLBACK] Redirecting to error (code flow):", errorUrl.toString());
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

    // Check 5-minute window for verification
    const createdAt = new Date(data.user.created_at).getTime();
    const now = new Date().getTime();
    const diffMinutes = (now - createdAt) / (1000 * 60);

    if (diffMinutes > 5) {
      // Expired - delete user and redirect to error
      console.log("[CALLBACK] Code flow - Account older than 5 minutes, deleting");
      const { createAdminClient } = await import("@/lib/supabase/admin");
      const adminSupabase = createAdminClient();
      
      if (!adminSupabase) {
        const expiredUrl = new URL(`${origin}/auth/verify-email`);
        expiredUrl.searchParams.set("error", "system_error");
        expiredUrl.searchParams.set("error_description", "System configuration error");
        expiredUrl.searchParams.set("email", emailParam);
        return NextResponse.redirect(expiredUrl.toString());
      }

      await adminSupabase.auth.admin.deleteUser(data.user.id);
      await supabase.auth.signOut();

      // Log failed verification attempt
      await logAuthActivity(data.user.email || "", "verification_failure", {
        reason: "expired_code",
        timeInMinutes: diffMinutes,
      });

      const expiredUrl = new URL(`${origin}/auth/verify-email`);
      expiredUrl.searchParams.set("error", "expired");
      expiredUrl.searchParams.set(
        "error_description",
        "Verification link expired (5-minute window exceeded). Please sign up again."
      );
      expiredUrl.searchParams.set("email", emailParam);

      console.log("[CALLBACK] Code flow - Redirecting to expired:", expiredUrl.toString());
      return NextResponse.redirect(expiredUrl.toString());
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
    const response = NextResponse.redirect(`${origin}/auth/login?verified=true`);
    
    return response;
  }

  // Return to error page on failure
  console.log("[CALLBACK] No token_hash or code provided, invalid request");
  return NextResponse.redirect(
    `${origin}/auth/verify-email?error=invalid_request&email=${encodeURIComponent(emailParam)}`
  );
}