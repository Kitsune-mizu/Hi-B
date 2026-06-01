import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { logAuthActivity } from "@/app/actions/auth-validation";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const token_hash = searchParams.get("token_hash");
  const type = searchParams.get("type");
  const next = searchParams.get("next") ?? "/";

  const supabase = await createClient();

  // Handle email verification using verifyOtp (doesn't require PKCE storage)
  if (token_hash && type === "email") {
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash,
      type: "email",
    });

    if (error) {
      // Log verification failure
      const email = searchParams.get("email") || "unknown";
      await logAuthActivity(email, "verification_failure", {
        reason: "verification_failed",
        errorMessage: error.message,
      });

      // Detect PKCE/code verifier errors and provide a clearer, non-sensitive message
      const errMsg = (error.message || '').toLowerCase();
      const errorUrl = new URL(`${origin}/auth/verify-email`);

      if (errMsg.includes('pkce') || errMsg.includes('code verifier') || errMsg.includes('code_verifier')) {
        errorUrl.searchParams.set("error", "verification_failed");
        errorUrl.searchParams.set("error_description", "Verification failed: link was opened on a different device. Please open the link in the original browser or request a new verification email.");
      } else {
        errorUrl.searchParams.set("error", "verification_failed");
        errorUrl.searchParams.set("error_description", error.message);
      }

      return NextResponse.redirect(errorUrl.toString());
    }

    if (!data?.user) {
      const errorUrl = new URL(`${origin}/auth/verify-email`);
      errorUrl.searchParams.set("error", "invalid_request");
      errorUrl.searchParams.set("error_description", "No user data returned");
      return NextResponse.redirect(errorUrl.toString());
    }

    // Check 5-minute window for verification
    const createdAt = new Date(data.user.created_at).getTime();
    const now = new Date().getTime();
    const diffMinutes = (now - createdAt) / (1000 * 60);

    if (diffMinutes > 5) {
      // Expired - delete user and redirect to error
      const { createAdminClient } = await import("@/lib/supabase/admin");
      const adminSupabase = createAdminClient();
      
      if (!adminSupabase) {
        const expiredUrl = new URL(`${origin}/auth/verify-email`);
        expiredUrl.searchParams.set("error", "system_error");
        expiredUrl.searchParams.set("error_description", "System configuration error");
        return NextResponse.redirect(expiredUrl.toString());
      }

      await adminSupabase.auth.admin.deleteUser(data.user.id);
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

      return NextResponse.redirect(expiredUrl.toString());
    }

    // Verification successful - log it
    await logAuthActivity(data.user.email || "", "verification_success", {
      userId: data.user.id,
      verifiedAt: new Date().toISOString(),
    });

    // After verification, redirect to login with success message
    // User needs to sign in with their credentials to establish a session
    const response = NextResponse.redirect(`${origin}/auth/login?verified=true`);
    
    return response;
  }

  // Fallback for old code-based verification (for backward compatibility)
  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      // Log verification failure
      const email = searchParams.get("email") || "unknown";
      await logAuthActivity(email, "verification_failure", {
        reason: "verification_failed",
        errorMessage: error.message,
      });

      const errorUrl = new URL(`${origin}/auth/verify-email`);
      errorUrl.searchParams.set("error", "verification_failed");
      errorUrl.searchParams.set("error_description", error.message);

      return NextResponse.redirect(errorUrl.toString());
    }

    if (!data?.user) {
      const errorUrl = new URL(`${origin}/auth/verify-email`);
      errorUrl.searchParams.set("error", "invalid_request");
      errorUrl.searchParams.set("error_description", "No user data returned");
      return NextResponse.redirect(errorUrl.toString());
    }

    // Check 5-minute window for verification
    const createdAt = new Date(data.user.created_at).getTime();
    const now = new Date().getTime();
    const diffMinutes = (now - createdAt) / (1000 * 60);

    if (diffMinutes > 5) {
      // Expired - delete user and redirect to error
      const { createAdminClient } = await import("@/lib/supabase/admin");
      const adminSupabase = createAdminClient();
      
      if (!adminSupabase) {
        const expiredUrl = new URL(`${origin}/auth/verify-email`);
        expiredUrl.searchParams.set("error", "system_error");
        expiredUrl.searchParams.set("error_description", "System configuration error");
        return NextResponse.redirect(expiredUrl.toString());
      }

      await adminSupabase.auth.admin.deleteUser(data.user.id);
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

      return NextResponse.redirect(expiredUrl.toString());
    }

    // Verification successful - log it
    await logAuthActivity(data.user.email || "", "verification_success", {
      userId: data.user.id,
      verifiedAt: new Date().toISOString(),
    });

    // After verification, redirect to login with success message
    // User needs to sign in with their credentials to establish a session
    const response = NextResponse.redirect(`${origin}/auth/login?verified=true`);
    
    return response;
  }

  // Return to error page on failure
  return NextResponse.redirect(
    `${origin}/auth/verify-email?error=invalid_request`
  );
}