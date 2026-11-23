import { createClient } from "@/lib/supabase/server";

export async function getAuthenticatedUserSession() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      ok: false as const,
      reason: "unauthenticated" as const,
    };
  }

  if (!user.email_confirmed_at) {
    return {
      ok: false as const,
      reason: "unverified" as const,
    };
  }

  return {
    ok: true as const,
    supabase,
    user,
  };
}
