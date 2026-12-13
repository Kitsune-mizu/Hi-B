import { NextResponse } from "next/server";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { getTrustedUserRole } from "@/lib/supabase/user-role";
import { getAdminDeviceLinkRequired } from "@/lib/account/admin-account-mode";
import { verifyAdminDeviceBinding } from "@/lib/account/admin-device-binding";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
};

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401, headers: NO_STORE_HEADERS },
      );
    }

    const role = await getTrustedUserRole(supabase, user.id);
    if (role !== "admin") {
      return NextResponse.json(
        { success: false, error: "Forbidden" },
        { status: 403, headers: NO_STORE_HEADERS },
      );
    }

    const deviceLinkRequired = await getAdminDeviceLinkRequired(
      supabase,
      user.id,
    );

    if (deviceLinkRequired) {
      const admin = createAdminClient();
      const deviceBinding = await verifyAdminDeviceBinding(
        admin,
        supabase,
        user.id,
        false,
      );

      if (!deviceBinding.ok) {
        return NextResponse.json(
          {
            success: false,
            error: "This Linked Admin device session has been replaced.",
            code: "DEVICE_BINDING_REPLACED",
          },
          { status: 401, headers: NO_STORE_HEADERS },
        );
      }
    }

    // Non-linked admins are checked by the middleware's Auth-session revocation guard.
    return NextResponse.json(
      { success: true },
      { headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    console.error("[ADMIN_SESSION_STATUS_ERROR]", error);
    return NextResponse.json(
      {
        success: false,
        error: "Admin device status is temporarily unavailable.",
      },
      { status: 503, headers: NO_STORE_HEADERS },
    );
  }
}
