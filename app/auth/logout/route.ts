import { NextResponse } from "next/server";
import { getAuthenticatedUserSession } from "@/lib/supabase/auth-session";
import { USER_ROLES } from "@/lib/constants";

async function handleLogout(request: Request) {
  const { origin } = new URL(request.url);
  let redirectUrl = `${origin}/`;

  try {
    const session = await getAuthenticatedUserSession();

    if (session.ok) {
      const { supabase, user } = session;
      // Role comes only from the protected profile table, never user_metadata.
      const { data: dbProfile, error: profileError } = await supabase
        .from("users")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError) {
        console.error("[Logout] Failed to resolve trusted user role:", profileError);
      }

      const userRole = dbProfile?.role || USER_ROLES.CUSTOMER;

      if (userRole === USER_ROLES.ADMIN) {
        redirectUrl = `${origin}/panel/login`;
      }

      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) {
        console.error("[Logout] Supabase sign out error:", signOutError);
      }
    }
  } catch (error) {
    console.error("[Logout] Unexpected error during logout:", error);
  }

  const response = NextResponse.redirect(redirectUrl);
  response.cookies.delete("last_login_role");
  response.cookies.delete("auth_verified");
  response.headers.set("Cache-Control", "no-cache, no-store, must-revalidate");
  response.headers.set("Pragma", "no-cache");
  response.headers.set("Expires", "0");

  return response;
}

export async function GET(request: Request) {
  return handleLogout(request);
}

export async function POST(request: Request) {
  return handleLogout(request);
}
