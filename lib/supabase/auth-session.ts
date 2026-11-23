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

  return {
    ok: true as const,
    supabase,
    user,
  };
}