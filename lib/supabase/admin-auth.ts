import { getAuthenticatedUserSession } from "@/lib/supabase/auth-session";
import { NextResponse } from "next/server";

export async function getAuthenticatedAdminSession() {
  const auth = await getAuthenticatedUserSession();

  if (!auth.ok) {
    return auth;
  }

  const { supabase, user } = auth;

  const { data: userData, error: userError } =
    await supabase
      .from("users")
      .select("role")
      .eq("id", user.id)
      .single();

  if (userError || userData?.role !== "admin") {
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