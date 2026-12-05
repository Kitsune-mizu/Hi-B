import { getAuthenticatedUserSession } from "@/lib/supabase/auth-session";
import { getTrustedUserRole } from "@/lib/supabase/user-role";
import { NextResponse } from "next/server";

async function getAuthenticatedAdminSession() {
  const auth = await getAuthenticatedUserSession();

  if (!auth.ok) {
    return auth;
  }

  const { supabase, user } = auth;

  const userRole = await getTrustedUserRole(supabase, user.id).catch(() => null);

  if (userRole !== "admin") {
    return {
      ok: false as const,
      reason: "forbidden" as const,
    };
  }

  return {
    ok: true as const,
    supabase,
    user,
  };
}

export async function requireAdminApiSession() {
  const auth = await getAuthenticatedAdminSession();

  if (!auth.ok) {
    const isUnauthenticated =
      auth.reason === "unauthenticated";

    return {
      ok: false as const,
      response: NextResponse.json(
        {
          error: isUnauthenticated
            ? "Unauthorized"
            : "Forbidden",
        },
        {
          status: isUnauthenticated ? 401 : 403,
        },
      ),
    };
  }

  return auth;
}
