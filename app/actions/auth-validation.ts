"use server";

import { createAdminClient } from "@/lib/supabase/server";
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

