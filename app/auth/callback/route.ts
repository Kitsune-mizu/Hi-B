import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { logAuthActivity } from "@/app/actions/auth-validation";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/";

  if (code) {
    const supabase = await createClient();
    
    // Exchange code for session - this handles PKCE automatically
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error && data?.user) {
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

      // Auto redirect to home after successful verification
      const response = NextResponse.redirect(`${origin}/?verified=true`);
      
      // Set additional cookies for session persistence
      response.cookies.set('auth_verified', 'true', {
        path: '/',
        maxAge: 60 * 60 * 24 * 30, // 30 days
        httpOnly: false,
        sameSite: 'lax'
      });

      return response;
    }

    // Handle error safely (error bisa null)
    const errorMessage = error?.message ?? "Verification failed";

    // Log verification failure
    const email = data?.user?.email || searchParams.get("email") || "unknown";
    await logAuthActivity(email, "verification_failure", {
      reason: "verification_failed",
      errorMessage: errorMessage,
    });

    const errorUrl = new URL(`${origin}/auth/verify-email`);
    errorUrl.searchParams.set("error", "verification_failed");
    errorUrl.searchParams.set("error_description", errorMessage);

    return NextResponse.redirect(errorUrl.toString());
  }

  // Return to error page on failure
  return NextResponse.redirect(
    `${origin}/auth/verify-email?error=invalid_request`
  );
}