import "server-only";

import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { getTrustedUserRole } from "@/lib/supabase/user-role";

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


/**
 * Restricted admin pages (customers, analytics, monitoring) are available only
 * to the linked full administrator. The parent admin layout still performs
 * the linked-device/session verification.
 */
export async function requireLinkedAdminPageAccess(): Promise<void> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/auth/login");

  const role = await getTrustedUserRole(supabase, user.id).catch(() => null);
  if (role !== "admin") redirect("/");

  const linkedMode = await getAdminDeviceLinkRequired(
    supabase,
    user.id,
  ).catch(() => null);

  if (linkedMode !== true) {
    redirect("/admin/dashboard?access=restricted");
  }
}
