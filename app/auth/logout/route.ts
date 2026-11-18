import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { cookies } from "next/headers";

export async function GET(request: Request) {
  const { origin } = new URL(request.url);
  const cookieStore = await cookies();
  let userRole = "customer"; // default
  let redirectUrl = `${origin}/`;

  try {
    const supabase = await createClient();

    // Get current user before signing out
    const { data: { user } } = await supabase.auth.getUser();

    if (user) {
      // Try to get role from user metadata first
      userRole = user?.app_metadata?.role || user?.user_metadata?.role;

      // If not in metadata, check database with admin client
      if (!userRole) {
        try {
          const adminSupabase = createAdminClient();
          const { data: dbProfile } = await adminSupabase
            .from("users")
            .select("role")
            .eq("id", user.id)
            .single();
          userRole = dbProfile?.role || "customer";
        } catch (dbError) {
          console.error("[Logout] Error fetching user role from DB:", dbError);
          userRole = "customer";
        }
      }
    }

    // Set redirect URL based on role
    redirectUrl = userRole === "admin" ? `${origin}/panel/login` : `${origin}/`;

    // Sign out from Supabase
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) {
      console.error("[Logout] Supabase sign out error:", signOutError);
    }
  } catch (error) {
    console.error("[Logout] Unexpected error during logout:", error);
    // Continue with redirect anyway
  }

  const response = NextResponse.redirect(redirectUrl);

  // Clear all auth-related cookies
  response.cookies.delete("last_login_role");
  response.cookies.delete("auth_verified");

  // Add security headers to prevent caching
  response.headers.set("Cache-Control", "no-cache, no-store, must-revalidate");
  response.headers.set("Pragma", "no-cache");
  response.headers.set("Expires", "0");

  return response;
}
