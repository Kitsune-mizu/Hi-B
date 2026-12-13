import { getAuthenticatedUserSession } from "@/lib/supabase/auth-session";
import { getTrustedUserRole } from "@/lib/supabase/user-role";
import { createAdminClient } from "@/lib/supabase/server";
import { verifyAdminDeviceBinding } from "@/lib/account/admin-device-binding";
import { getAdminDeviceLinkRequired } from "@/lib/account/admin-account-mode";
import { NextResponse } from "next/server";

export type AdminApiModule =
  | "dashboard"
  | "products"
  | "orders"
  | "order-delete"
  | "settings"
  | "customers"
  | "analytics"
  | "monitoring"
  | "payments";

const OPERATOR_ALLOWED_MODULES = new Set<AdminApiModule>([
  "dashboard",
  "products",
  "orders",
  "settings",
]);

async function getAuthenticatedAdminSession() {
  const auth = await getAuthenticatedUserSession();

  if (!auth.ok) {
    return auth;
  }

  const { supabase, user } = auth;

  const userRole = await getTrustedUserRole(supabase, user.id).catch(() => null);

  if (userRole !== "admin") {
    return {
      ok: false as const,
      reason: "forbidden" as const,
    };
  }

  let deviceLinkRequired: boolean;
  try {
    deviceLinkRequired = await getAdminDeviceLinkRequired(supabase, user.id);
  } catch {
    return {
      ok: false as const,
      reason: "service_unavailable" as const,
    };
  }

  if (deviceLinkRequired) {
    const admin = createAdminClient();
    if (!admin) {
      return {
        ok: false as const,
        reason: "service_unavailable" as const,
      };
    }

    const deviceBinding = await verifyAdminDeviceBinding(admin, supabase, user.id, true).catch(() => ({ ok: false as const }));
    if (!deviceBinding.ok) {
      await supabase.auth.signOut({ scope: "local" });
      return {
        ok: false as const,
        reason: "device_not_linked" as const,
      };
    }
  }

  return {
    ok: true as const,
    supabase,
    user,
    deviceLinkRequired,
  };
}

export async function requireAdminApiSession(module: AdminApiModule) {
  const auth = await getAuthenticatedAdminSession();

  if (!auth.ok) {
    const isUnauthenticated = auth.reason === "unauthenticated";
    const isUnavailable = auth.reason === "service_unavailable";

    return {
      ok: false as const,
      response: NextResponse.json(
        {
          error: isUnavailable
            ? "Security service temporarily unavailable"
            : isUnauthenticated
              ? "Unauthorized"
              : "Forbidden",
        },
        {
          status: isUnavailable ? 503 : isUnauthenticated ? 401 : 403,
          headers: { "Cache-Control": "no-store" },
        },
      ),
    };
  }

  if (!auth.deviceLinkRequired && !OPERATOR_ALLOWED_MODULES.has(module)) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "This module requires a linked administrator account." },
        {
          status: 403,
          headers: { "Cache-Control": "no-store" },
        },
      ),
    };
  }

  return auth;
}
