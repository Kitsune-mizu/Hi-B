"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { supabaseOperation, formatErrorMessage } from "@/lib/supabase/utils";
import { z } from "zod";

export type LoginAuditType = "login_attempt" | "login_success" | "login_failure" | "role_mismatch" | "verification_attempt" | "verification_success" | "verification_failure";

// Validation schemas
const emailSchema = z.string().email("Invalid email address");
const metadataSchema = z.record(z.string(), z.any()).optional();

/**
 * Enhanced auth activity logging with error handling
 */
export async function logAuthActivity(
  email: string,
  type: LoginAuditType,
  metadata: Record<string, any> = {}
): Promise<{ success: boolean; error?: string }> {
  try {
    // Validate inputs
    const validatedEmail = emailSchema.parse(email);
    const validatedMetadata = metadataSchema.parse(metadata);

    const result = await supabaseOperation(async () => {
      const supabase = createAdminClient();
      if (!supabase) {
        return { data: null, error: "Database configuration error" };
      }
      
      const { data, error } = await supabase
        .from("auth_logs")
        .insert({
          email: validatedEmail,
          activity_type: type,
          metadata: validatedMetadata,
          user_agent: validatedMetadata?.userAgent || "unknown",
          ip_address: validatedMetadata?.ip || "unknown"
        })
        .select();

      return { data, error };
    }, "Failed to log authentication activity");

    if (result.error) {
      console.error("[AuthLog] Failed to log activity:", formatErrorMessage(result.error));
      return { success: false, error: formatErrorMessage(result.error) };
    }

    return { success: true };
  } catch (error) {
    console.error("[AuthLog] Validation error:", error);
    return { success: false, error: "Invalid input data" };
  }
}

/**
 * Enhanced user role checking with proper error handling
 * @param email - User's email
 * @returns - User role string or null if not found
 */
export async function checkUserRole(email: string): Promise<{ role: string | null; error?: string }> {
  try {
    // Validate input
    const validatedEmail = emailSchema.parse(email);

    const result = await supabaseOperation(async () => {
      const supabase = createAdminClient();
      if (!supabase) {
        return { data: null, error: "Database configuration error" };
      }

      const { data, error } = await supabase
        .from("users")
        .select("role")
        .eq("email", validatedEmail)
        .single();

      return { data, error };
    }, "Failed to check user role");

    if (result.error) {
      console.error("[Auth] Role check failed:", formatErrorMessage(result.error));
      return { role: null, error: formatErrorMessage(result.error) };
    }

    return { role: result.data?.role || null };
  } catch (error) {
    console.error("[Auth] Role check validation error:", error);
    return { role: null, error: "Invalid email format" };
  }
}

/**
 * Comprehensive user validation for authentication
 */
export async function validateUserForAuth(
  email: string,
  context: "customer" | "admin"
): Promise<{ valid: boolean; error?: string; role?: string }> {
  try {
    const validatedEmail = emailSchema.parse(email);

    // Check if user exists and get role
    const roleResult = await checkUserRole(validatedEmail);
    
    if (roleResult.error) {
      return { valid: false, error: roleResult.error };
    }

    if (!roleResult.role) {
      return { valid: false, error: "User not found" };
    }

    // Context-specific validation
    if (context === "customer" && roleResult.role === "admin") {
      return { 
        valid: false, 
        error: "Admin accounts must use admin panel",
        role: roleResult.role 
      };
    }

    if (context === "admin" && roleResult.role !== "admin") {
      return { 
        valid: false, 
        error: "Access denied. Admin only.",
        role: roleResult.role 
      };
    }

    return { valid: true, role: roleResult.role };
  } catch (error) {
    console.error("[Auth] User validation error:", error);
    return { valid: false, error: "Validation failed" };
  }
}
