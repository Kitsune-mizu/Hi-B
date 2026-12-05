import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Resolve a user's canonical role from the RLS-protected profile table.
 * This helper accepts the caller's authenticated client; it never uses
 * service-role credentials and never trusts user-editable Auth metadata.
 */
export async function getTrustedUserRole(
  supabase: SupabaseClient,
  userId: string,
): Promise<string | null> {
  const { data, error } = await supabase
    .from("users")
    .select("role")
    .eq("id", userId)
    .maybeSingle();

  if (error) throw error;
  return data?.role ?? null;
}
