"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { redirect } from "next/navigation";
import { USER_ROLES } from "@/lib/constants";
import { createLoggedSupabaseClient } from "@/lib/supabase/logger";
import { logAuthActivity } from "@/app/actions/auth-validation";
import { cookies } from "next/headers";
import { verifyRecoveryCookieValue } from "@/lib/recovery-cookie";

export type AuthResult = {
  success: boolean;
  error?: string;
  redirectTo?: string;
  details?: any;
};

export type PasswordChangeResult = {
  success: boolean;
  error?: string;
};

// Helper function to serialize error objects for client consumption
function serializeError(error: any): { message: string; code?: string; details?: any } {
  if (!error) return { message: 'Unknown error' };
  
  return {
    message: error.message || 'Unknown error',
    code: error.code || 'unknown_error',
    details: error.details || null
  };
}

// Simplified error logging function
function logAuthError(context: string, error: any, additionalData?: any) {
  if (error && error.message === "Auth session missing!") {
    return; // Don't log this as an error - it's normal for unauthenticated users
  }
  
  console.error(`[AuthError][${context}]`, {
    message: error?.message,
    code: error?.code,
    additionalData,
  });
}

export async function signInUser(
  email: string,
  password: string,
  context: "customer" | "admin"
): Promise<AuthResult> {
  try {
    // Input validation
    if (!email || !password) {
      return {
        success: false,
        error: "Email and password are required",
        details: { missingFields: { email: !email, password: !password } }
      };
    }

    // OPTIMASI: Gunakan client langsung untuk meminimalkan overhead bottleneck logger pada flow login
    const supabase = await createClient();
    
    if (!supabase) {
      logAuthError('signInUser', new Error('Supabase client not initialized'), { context });
      return {
        success: false,
        error: "Supabase configuration is missing. Please check your environment variables.",
      };
    }
    
    // Step 1: Authenticate
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email: email.toLowerCase().trim(),
      password,
    });

    if (authError) {
      logAuthError('signInUser', authError, { 
        email: email.toLowerCase(), 
        context,
        errorType: 'auth_error'
      });
      
      if (authError.message?.includes('Invalid login credentials')) {
        return {
          success: false,
          error: "Invalid email or password",
          details: { errorType: 'invalid_credentials' }
        };
      }
      
      if (authError.message?.includes('Email not confirmed')) {
        return {
          success: false,
          error: "Please verify your email first",
          details: { errorType: 'email_not_confirmed' }
        };
      }

      return {
        success: false,
        error: authError.message || "Authentication failed",
        details: { errorType: 'auth_failed', serializedError: serializeError(authError) }
      };
    }

    if (!authData.user) {
      logAuthError('signInUser', new Error('No user data returned'), { context });
      return {
        success: false,
        error: "Authentication failed - no user data",
        details: { errorType: 'no_user_data' }
      };
    }

    // Step 1.5: Check email verification using admin client for accurate verification status
    const adminSupabase = createAdminClient();
    if (!adminSupabase) {
      logAuthError('signInUser', new Error('Admin client not initialized'), { context });
      await supabase.auth.signOut();
      return {
        success: false,
        error: "Database configuration error",
        details: { errorType: 'admin_client_error' }
      };
    }

    // Get fresh user data from auth to check verification status
    const { data: { users }, error: listError } = await adminSupabase.auth.admin.listUsers();
    if (listError) {
      logAuthError('signInUser', listError, { context, errorType: 'list_users_error' });
      await supabase.auth.signOut();
      return {
        success: false,
        error: "Failed to verify user status",
        details: { errorType: 'user_list_failed' }
      };
    }

    const freshUser = users.find((u: any) => u.id === authData.user.id);
    if (!freshUser) {
      await supabase.auth.signOut();
      return {
        success: false,
        error: "User not found",
        details: { errorType: 'user_not_found' }
      };
    }

    // Check if email is verified
    const isEmailVerified = freshUser.email_confirmed_at !== null && freshUser.email_confirmed_at !== undefined;
    
    if (!isEmailVerified) {
      logAuthError('signInUser', new Error('Email not verified'), { 
        email: freshUser.email,
        email_confirmed_at: freshUser.email_confirmed_at,
        userId: freshUser.id,
        context
      });
      
      await supabase.auth.signOut();
      
      return {
        success: false,
        error: "Please verify your email address to continue. Check your inbox for the verification link.",
        redirectTo: `/auth/verify-email?email=${encodeURIComponent(freshUser.email || '')}`,
        details: { errorType: 'email_not_verified', email: freshUser.email }
      };
    }
    
    try {
      // OPTIMASI BONUS: Hanya select field "role" karena name & email tidak digunakan untuk login validation
      const { data: userProfile, error: profileError } = await adminSupabase
        .from("users")
        .select("role")
        .eq("id", authData.user.id)
        .single();

      if (profileError) {
        logAuthError('signInUser', profileError, { 
          userId: authData.user.id,
          context,
          errorType: 'profile_query_error'
        });
        
        await supabase.auth.signOut();
        
        if (profileError.message?.includes('Database error querying schema')) {
          return {
            success: false,
            error: "Database schema error. Please try again or contact support.",
            details: { errorType: 'schema_error', serializedError: serializeError(profileError) }
          };
        }
        
        if (profileError.code === 'PGRST116') {
          return {
            success: false,
            error: "User profile not found. Please sign up first.",
            details: { errorType: 'profile_not_found' }
          };
        }

        return {
          success: false,
          error: "Failed to verify user profile",
          details: { errorType: 'profile_verification_failed', serializedError: serializeError(profileError) }
        };
      }

      if (!userProfile) {
        logAuthError('signInUser', new Error('User profile is null'), { 
          userId: authData.user.id,
          context
        });
        await supabase.auth.signOut();
        return {
          success: false,
          error: "User profile not found",
          details: { errorType: 'profile_null' }
        };
      }

      // OPTIMASI UTAMA: Jalankan insert login history secara non-blocking async (background task)
      // Tanpa await, tanpa .select(), dan tanpa log besar agar tidak menahan proses redirect user
      adminSupabase
        .from("login_history")
        .insert({
          user_id: authData.user.id,
        })
        .then(({ error: historyError }) => {
          if (historyError) {
            console.error("[LOGIN_HISTORY_ERROR]", historyError);
          }
        });

      // Step 3: Context-specific validation
      if (context === "customer") {
        if (userProfile.role === USER_ROLES.ADMIN) {
          logAuthError('signInUser', new Error('Admin accessing customer login'), { 
            email: authData.user.email,
            role: userProfile.role
          });
          await supabase.auth.signOut();
          return {
            success: false,
            error: "Admin accounts must use the admin panel.",
            redirectTo: "/panel/login",
            details: { errorType: 'admin_customer_login' }
          };
        }
        
        return {
          success: true,
          redirectTo: "/",
          details: { user: { role: userProfile.role, email: authData.user.email } }
        };
      } else {
        if (userProfile.role !== USER_ROLES.ADMIN) {
          logAuthError('signInUser', new Error('Non-admin accessing admin panel'), { 
            email: authData.user.email,
            role: userProfile.role,
            context
          });
          await supabase.auth.signOut();
          return {
            success: false,
            error: "Only admin accounts may access the admin panel.",
            redirectTo: "/auth/login",
            details: { errorType: 'non_admin_access', userRole: userProfile.role }
          };
        }
        
        return {
          success: true,
          redirectTo: "/admin/dashboard",
          details: { user: { role: userProfile.role, email: authData.user.email } }
        };
      }
    } catch (dbError) {
      logAuthError('signInUser', dbError, { 
        userId: authData.user.id,
        context,
        errorType: 'database_query_exception'
      });
      await supabase.auth.signOut();
      return {
        success: false,
        error: "Database error during profile verification",
        details: { errorType: 'database_exception', serializedError: serializeError(dbError) }
      };
    }
  } catch (error) {
    logAuthError('signInUser', error, { context, errorType: 'unexpected_error' });
    return {
      success: false,
      error: "An unexpected error occurred during login",
      details: { errorType: 'unexpected_exception', serializedError: serializeError(error) }
    };
  }
}

export async function signOutUser(
  context: "customer" | "admin" = "customer"
): Promise<void> {
  let redirectTo = "/";

  try {
    const supabase = createLoggedSupabaseClient(await createClient(), 'signOutUser');
    if (!supabase) {
      logAuthError('signOutUser', new Error('Supabase client not initialized'), { context });
      redirectTo = context === "admin" ? "/panel/login" : "/";
    } else {
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) {
        logAuthError('signOutUser', signOutError, { context, errorType: 'sign_out_error' });
      }
      redirectTo = context === "admin" ? "/panel/login" : "/";
    }
  } catch (error) {
    logAuthError('signOutUser', error, { context, errorType: 'unexpected_error' });
    redirectTo = context === "admin" ? "/panel/login" : "/";
  } finally {
    redirect(redirectTo);
  }
}

export async function getCurrentUserRole(userId: string): Promise<string | null> {
  try {
    if (!userId) return null;

    const adminSupabase = createLoggedSupabaseClient(createAdminClient(), 'getCurrentUserRole');
    if (!adminSupabase) return null;
    
    const { data, error } = await adminSupabase
      .from("users")
      .select("role")
      .eq("id", userId)
      .single();
    
    if (error) return null;
    return data?.role || null;
  } catch (error) {
    return null;
  }
}

export async function validateUserSession(userId: string): Promise<{
  isValid: boolean;
  user?: any;
  error?: string;
}> {
  try {
    if (!userId) return { isValid: false, error: 'No user ID provided' };

    const adminSupabase = createLoggedSupabaseClient(createAdminClient(), 'validateUserSession');
    if (!adminSupabase) return { isValid: false, error: 'Database configuration error' };

    const { data: authUser, error: authError } = await adminSupabase.auth.admin.getUserById(userId);
    if (authError || !authUser.user) return { isValid: false, error: 'User not found in auth system' };

    const { data: profile, error: profileError } = await adminSupabase
      .from("users")
      .select("role, name")
      .eq("id", userId)
      .single();

    if (profileError || !profile) return { isValid: false, error: 'User profile not found' };

    return {
      isValid: true,
      user: {
        id: authUser.user.id,
        email: authUser.user.email,
        email_confirmed_at: authUser.user.email_confirmed_at,
        role: profile.role,
        name: profile.name
      }
    };
  } catch (error) {
    return { isValid: false, error: 'Session validation failed' };
  }
}

export async function checkVerificationStatus(email: string): Promise<{
  verified: boolean;
  error?: string;
}> {
  try {
    if (!email) return { verified: false, error: 'Email is required' };

    const normalizedEmail = email.trim().toLowerCase();

    const adminSupabase = createLoggedSupabaseClient(createAdminClient(), 'checkVerificationStatus');
    if (!adminSupabase) return { verified: false, error: 'Database configuration error' };

    const { data: users, error: usersError } = await adminSupabase.auth.admin.listUsers();
    if (usersError) return { verified: false, error: 'Failed to check verification status' };

    const user = users.users.find((u: any) => u.email?.toLowerCase() === normalizedEmail);
    if (!user) {
      console.log("[CHECK_VERIFICATION]", {
        email: normalizedEmail,
        found: false,
        reason: 'user_not_found',
      });
      return { verified: false, error: 'User not found' };
    }

    const isVerified = !!user.email_confirmed_at;
    
    console.log("[CHECK_VERIFICATION]", {
      email: normalizedEmail,
      found: true,
      verified: isVerified,
      emailConfirmedAt: user.email_confirmed_at,
    });
    
    if (isVerified) {
      await logAuthActivity(email, 'verification_success', {
        userId: user.id,
        verifiedAt: user.email_confirmed_at,
      });
    }

    return { verified: isVerified };
  } catch (error) {
    console.error("[CHECK_VERIFICATION] Error:", error);
    return { verified: false, error: 'Verification check failed' };
  }
}

export async function signUpUser(
  email: string,
  password: string,
  name: string,
  redirectTo?: string
): Promise<AuthResult> {
  try {
    // Input validation
    if (!email || !password || !name) {
      return {
        success: false,
        error: "Email, password, and name are required",
      };
    }

    if (password.length < 6) {
      return {
        success: false,
        error: "Password must be at least 6 characters",
      };
    }

    // Use admin client for signup to avoid PKCE storage issues
    // Admin client doesn't require PKCE code verifier storage
    const adminSupabase = createAdminClient();
    if (!adminSupabase) {
      return {
        success: false,
        error: "System configuration error. Please try again.",
      };
    }

    // Get the origin for redirect URL
    const origin = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

    // Create auth user via admin client (no session created)
    const { data, error } = await adminSupabase.auth.admin.createUser({
      email: email.toLowerCase().trim(),
      password,
      email_confirm: false,
      user_metadata: { name },
    });

    if (error) {
      logAuthError('signUpUser', error, { 
        email: email.toLowerCase(),
        errorType: 'signup_error'
      });
      
      return {
        success: false,
        error: error.message || "Signup failed",
        details: { errorType: 'signup_failed', serializedError: serializeError(error) }
      };
    }

    if (!data.user) {
      logAuthError('signUpUser', new Error('No user data returned'), { email });
      return {
        success: false,
        error: "Signup failed - no user data",
        details: { errorType: 'no_user_data' }
      };
    }

    const userEmail = data.user.email ?? email.toLowerCase().trim();

    // Delete any existing profile with this email (handles retry cases where profile exists but auth failed)
    // This prevents duplicate key errors on insert
    try {
      const { error: deleteExistingError } = await adminSupabase
        .from("users")
        .delete()
        .eq("email", userEmail.toLowerCase());
      
      if (deleteExistingError) {
        console.warn('[signUpUser] Warning deleting existing profile:', deleteExistingError.message);
      }
    } catch (err) {
      console.warn('[signUpUser] Warning during existing profile cleanup:', err);
    }

    // Create user profile in public.users table
    const { error: profileError } = await adminSupabase
      .from("users")
      .insert({
        id: data.user.id,
        name,
        email: userEmail,
        role: 'customer',
      });

    if (profileError) {
      logAuthError('signUpUser', profileError, { 
        email, 
        errorType: 'profile_creation_error' 
      });
      // Delete the auth user if profile creation fails
      await adminSupabase.auth.admin.deleteUser(data.user.id);
      return {
        success: false,
        error: "Failed to create user profile",
        details: { errorType: 'profile_creation_failed' }
      };
    }

    // Create notification settings
    await adminSupabase
      .from("notification_settings")
      .insert({
        user_id: data.user.id,
      })
      .then(({ error: nsError }) => {
        if (nsError) {
          console.error("[SIGNUP] Failed to create notification settings:", nsError);
        }
      });

    // Log signup attempt
    await logAuthActivity(email, "verification_attempt", {
      userId: data.user.id,
    });

    // Ensure verification email uses token_hash (OTP) flow so link works cross-device
    try {
      const supabase = await createClient();
      const origin = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

      const { error: resendError } = await supabase.auth.resend({
        type: 'signup',
        email: userEmail,
        options: {
          emailRedirectTo: `${origin}/auth/callback?email=${encodeURIComponent(userEmail)}`,
        },
      });

      if (resendError) {
        console.error('[signUpUser] resend error', resendError);
      }
    } catch (resendErr) {
      console.error('[signUpUser] resend unexpected error', resendErr);
    }

    // Return success with redirect to verify-email page
    return {
      success: true,
      redirectTo: `/auth/verify-email?email=${encodeURIComponent(email)}`,
      details: { 
        user: { id: data.user.id, email: userEmail, emailConfirmed: false }
      }
    };
  } catch (error) {
    logAuthError('signUpUser', error, { errorType: 'unexpected_error' });
    return {
      success: false,
      error: "An unexpected error occurred during signup",
      details: { errorType: 'unexpected_exception', serializedError: serializeError(error) }
    };
  }
}


export async function changePassword(
  currentPassword: string,
  newPassword: string,
): Promise<PasswordChangeResult> {
  try {
    if (!currentPassword) {
      return {
        success: false,
        error: "Current password is required.",
      };
    }

    if (!newPassword || newPassword.length < 8) {
      return {
        success: false,
        error: "New password must be at least 8 characters long.",
      };
    }

    if (currentPassword === newPassword) {
      return {
        success: false,
        error: "New password must be different from current password.",
      };
    }

    const supabase = await createClient();

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return {
        success: false,
        error: "User not authenticated.",
      };
    }

    // Supabase Auth verifies the current password before updating.
    const { error: updateError } = await supabase.auth.updateUser({
      password: newPassword,
      current_password: currentPassword,
    });

    if (updateError) {
      console.error("[changePassword] Update failed:", updateError.message);

      return {
        success: false,
        error: updateError.message,
      };
    }

    // Record password change history.
    const adminSupabase = createAdminClient();

    if (adminSupabase) {
      const { error: historyError } = await adminSupabase
        .from("password_history")
        .insert({
          user_id: user.id,
        });

      if (historyError) {
        console.error("[PASSWORD_HISTORY_ERROR]", historyError);
      }
    }

    return { success: true };
  } catch (error) {
    console.error("[changePassword] Unexpected error:", error);

    return {
      success: false,
      error: "An unexpected error occurred.",
    };
  }
}

/**
 * Reset password after a verified Supabase recovery callback.
 */
export async function resetPasswordAfterRecovery(
  newPassword: string,
): Promise<PasswordChangeResult> {
  const RECOVERY_COOKIE = "hibi_password_recovery";

  try {
    if (!newPassword || newPassword.length < 8) {
      return {
        success: false,
        error: "Password must be at least 8 characters long",
      };
    }

    // Verify the signed recovery cookie against the authenticated user.
    const cookieStore = await cookies();
    const recoveryCookie = cookieStore.get(RECOVERY_COOKIE)?.value;

    const supabase = await createClient();

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (
      userError ||
      !user ||
      !verifyRecoveryCookieValue(recoveryCookie, user.id)
    ) {
      cookieStore.delete(RECOVERY_COOKIE);

      return {
        success: false,
        error: "Invalid or expired recovery session. Please request a new reset link.",
      };
    }

    const { error: updateError } = await supabase.auth.updateUser({
      password: newPassword,
    });

    if (updateError) {
      return {
        success: false,
        error: updateError.message || "Failed to reset password",
      };
    }

    // Record password change history.
    const adminSupabase = createAdminClient();

    if (adminSupabase) {
      const { error: historyError } = await adminSupabase
        .from("password_history")
        .insert({
          user_id: user.id,
        });

      if (historyError) {
        console.error("[PASSWORD_HISTORY_ERROR]", historyError);
      }
    }

    // Clear the recovery marker and end this temporary session.
    cookieStore.delete(RECOVERY_COOKIE);

    const { error: signOutError } = await supabase.auth.signOut({
      scope: "local",
    });

    if (signOutError) {
      console.error("[RESET_PASSWORD_SIGNOUT_ERROR]", signOutError);
    }

    return { success: true };
  } catch (error) {
    console.error("[resetPasswordAfterRecovery] Unexpected error:", error);

    return {
      success: false,
      error: "An unexpected error occurred while resetting your password.",
    };
  }
}

export async function checkPasswordRecoverySession(): Promise<{
  valid: boolean;
}> {
  const RECOVERY_COOKIE = "hibi_password_recovery";

  try {
    const cookieStore = await cookies();
    const recoveryCookie = cookieStore.get(RECOVERY_COOKIE)?.value;

    if (!recoveryCookie) {
      return { valid: false };
    }

    const supabase = await createClient();

    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (
      error ||
      !user ||
      !verifyRecoveryCookieValue(recoveryCookie, user.id)
    ) {
      cookieStore.delete(RECOVERY_COOKIE);
      return { valid: false };
    }

    return { valid: true };
  } catch (error) {
    console.error("[checkPasswordRecoverySession]", error);
    return { valid: false };
  }
}

export async function confirmEmailByAdmin(email: string): Promise<{ success: boolean; error?: string }> {
  try {
    if (!email) return { success: false, error: "Email is required" };

    const adminSupabase = createAdminClient();
    if (!adminSupabase) return { success: false, error: 'Admin client not initialized' };

    // Find the user by email using the admin API
    const { data: usersData, error: listError } = await adminSupabase.auth.admin.listUsers();
    if (listError) return { success: false, error: 'Failed to list users' };

    const found = usersData.users.find((u: any) => u.email === email.toLowerCase());
    if (!found) return { success: false, error: 'User not found' };

    // If already verified, return success
    if (found.email_confirmed_at) {
      await logAuthActivity(email, 'verification_success', { method: 'admin_confirm_already' });
      return { success: true };
    }

    // Attempt to mark email as confirmed via admin API. Use updateUserById if available.
    try {
      // supabase-js admin API supports updateUserById(userId, metadata)
      // If the method name differs in your client version, adapt accordingly.
      const { data: updated, error: updateError } = await (adminSupabase.auth.admin as any).updateUserById(found.id, {
        email_confirmed_at: new Date().toISOString(),
      });

      if (updateError) {
        return { success: false, error: updateError.message || 'Failed to update user verification' };
      }

      await logAuthActivity(email, 'verification_success', { method: 'admin_confirm' });
      return { success: true };
    } catch (innerErr) {
      return { success: false, error: 'Admin update method unavailable or failed' };
    }
  } catch (error) {
    return { success: false, error: 'Unexpected error during admin confirmation' };
  }
}