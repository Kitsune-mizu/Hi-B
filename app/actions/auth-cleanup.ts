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
    // Attempt to list users to find if this email exists and is unverified
    // If this fails with "Database error", it's usually a Supabase infrastructure/permission issue
    const { data: users, error } = await supabase.auth.admin.listUsers();
    
    if (error) {
      console.warn("[Cleanup] Skipping cleanup due to Supabase API error:", error.message);
      return { success: false, error: error.message };
    }

    const unverifiedUser = users.users.find(
      (u) => u.email === email && !u.email_confirmed_at
    );

    if (unverifiedUser) {
      const createdAt = new Date(unverifiedUser.created_at).getTime();
      const now = new Date().getTime();
      const diffMinutes = (now - createdAt) / (1000 * 60);

      // If more than 5 minutes have passed, delete the user
      if (diffMinutes >= 5) {
        const { error: deleteError } = await supabase.auth.admin.deleteUser(
          unverifiedUser.id
        );
        
        if (deleteError) {
          console.error("[Cleanup] Error deleting user:", deleteError);
          return { success: false, error: deleteError.message };
        }
        
        // Also call the DB cleanup function to remove tokens and other expired unverified users
        await supabase.rpc("cleanup_expired_unverified_users");
        
        console.log(`[Cleanup] Deleted expired unverified user: ${email}`);
        return { success: true, deleted: true };
      }
    } else {
      // Even if this specific user doesn't exist, run general cleanup for others
      await supabase.rpc("cleanup_expired_unverified_users");
    }
  } catch (err) {
    // Catch-all to ensure auth flow never breaks
    console.warn("[Cleanup] Unexpected error during cleanup:", err);
  }

  return { success: true, deleted: false };
}
