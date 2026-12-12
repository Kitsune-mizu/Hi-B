import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Returns true unless the trusted profile explicitly opts the admin account
 * out of single-device binding. Missing profiles/errors fail closed.
 */
export async function getAdminDeviceLinkRequired(
  supabase: SupabaseClient,
  userId: string,
): Promise<boolean> {
  const { data, error } = await supabase
    .from("users")
    .select("role, device_link_required")
    .eq("id", userId)
    .maybeSingle();

  if (error) throw error;
  return data?.role === "admin" ? data.device_link_required !== false : true;
}
