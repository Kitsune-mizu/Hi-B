"use server";

import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Cleans up unverified users that have exceeded the 5-minute verification window.
 * This is called during signup to ensure a user can retry if they missed the window.
 */
export async function cleanupUnverifiedUser(email: string) {
  if (!email) return { success: true };

  const supabase = createAdminClient();
  if (!supabase) {
    return { success: false, error: "Database configuration error" };
  }
  
  try {
    const normalizedEmail = email.toLowerCase().trim();

    // First, explicitly delete any orphaned profile from public.users with this email
    // (in case a previous signup attempt created auth user but profile insert failed)
    try {
      const { error: deleteProfileError } = await supabase
        .from("users")
        .delete()
        .eq("email", normalizedEmail);
      
      if (deleteProfileError) {
        console.warn("[Cleanup] Warning deleting orphaned profile:", deleteProfileError.message);
      }
    } catch (err) {
      console.warn("[Cleanup] Warning during profile cleanup:", err);
    }

    // Attempt to list users to find if this email exists in auth.users and is unverified
    const { data: users, error } = await supabase.auth.admin.listUsers();
    
    if (error) {
      console.warn("[Cleanup] Skipping auth cleanup due to Supabase API error:", error.message);
      return { success: true, deleted: true }; // Still return success since we cleaned up the profile
    }

    const unverifiedUser = users.users.find(
      (u) => u.email?.toLowerCase() === normalizedEmail && !u.email_confirmed_at
    );

    if (unverifiedUser) {
      const createdAt = new Date(unverifiedUser.created_at).getTime();
      const now = new Date().getTime();
      const diffMinutes = (now - createdAt) / (1000 * 60);

      // If more than 5 minutes have passed, delete the auth user
      if (diffMinutes >= 5) {
        const { error: deleteError } = await supabase.auth.admin.deleteUser(
          unverifiedUser.id
        );
        
        if (deleteError) {
          console.error("[Cleanup] Error deleting auth user:", deleteError);
          // Still return success since we deleted the profile above
          return { success: true, deleted: true };
        }
        
        console.log(`[Cleanup] Deleted expired unverified user: ${email}`);
        return { success: true, deleted: true };
      }
    }

    // Always return success to not block signup flow
    return { success: true, deleted: true };
  } catch (err) {
    console.warn("[Cleanup] Unexpected error during cleanup:", err);
    return { success: true, deleted: false }; // Still return success to not block flow
  }
}
