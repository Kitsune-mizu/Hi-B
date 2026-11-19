import "server-only";

import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { hashForLogging } from "@/lib/helpers/security-helpers";

export async function logSecurityEvent(
  eventType: string,
  details: Record<string, unknown>,
  severity: "low" | "medium" | "high" = "low",
): Promise<void> {
  const headersList = await headers();
  const ip =
    headersList.get("x-forwarded-for")?.split(",")[0] ||
    headersList.get("x-real-ip") ||
    "unknown";
  const sanitizedDetails = {
    ...details,
    email:
      typeof details.email === "string"
        ? await hashForLogging(details.email)
        : undefined,
    phone:
      typeof details.phone === "string"
        ? await hashForLogging(details.phone)
        : undefined,
  };
  const { error } = await createAdminClient().from("audit_logs").insert({
    event_type: eventType,
    severity,
    details: sanitizedDetails,
    ip_address: ip,
  });

  if (error) {
    throw new Error(`Failed to write security audit event: ${error.message}`);
  }

  console.log(`[Security] ${eventType} (${severity}):`, sanitizedDetails);
}
