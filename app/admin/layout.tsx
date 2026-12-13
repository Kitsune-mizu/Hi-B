import { createClient, createAdminClient } from "@/lib/supabase/server";
import { verifyAdminDeviceBinding } from "@/lib/account/admin-device-binding";
import { getAdminDeviceLinkRequired } from "@/lib/account/admin-account-mode";
import { getTrustedUserRole } from "@/lib/supabase/user-role";
import { AdminHeader } from "@/components/admin/admin-header";
import { redirect } from "next/navigation";
import { AdminSidebar } from "@/components/admin/admin-sidebar";
import { AdminModeProvider } from "@/components/admin/admin-mode-context";
import { Suspense } from "react";
import { CyberGridBackdrop } from "@/components/ui/neo-tokyo-accents";
import { AdminTransitionLoader } from "@/components/loaders/admin-transition-loader";
import { AdminSessionRevocationGuard } from "@/components/admin/admin-session-revocation-guard";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");

  const userRole = await getTrustedUserRole(supabase, user.id).catch((error) => {
    console.error("[AdminLayout] Role lookup failed:", error);
    return null;
  });

  if (userRole !== "admin") redirect("/");

  let deviceLinkRequired: boolean;
  try {
    deviceLinkRequired = await getAdminDeviceLinkRequired(supabase, user.id);
  } catch (error) {
    console.error("[AdminLayout] Account mode lookup failed:", error);
    await supabase.auth.signOut({ scope: "local" });
    redirect("/panel/login?error=account_mode_unavailable");
  }

  if (deviceLinkRequired) {
    const admin = createAdminClient();
    const deviceBinding = admin
      ? await verifyAdminDeviceBinding(admin, supabase, user.id, true).catch(() => ({ ok: false as const }))
      : { ok: false as const };

    if (!deviceBinding.ok) {
      await supabase.auth.signOut({ scope: "local" });
      redirect("/panel/login?error=device_session_required");
    }
  }

  const userProfile = {
    id: user.id,
    name: user.user_metadata?.name || "Admin",
    role: "admin",
  };

  return (
    <AdminModeProvider deviceLinkRequired={deviceLinkRequired}>
      <AdminSessionRevocationGuard
        mode={deviceLinkRequired ? "linked-device" : "auth-session"}
      />
      <div className="flex min-h-screen flex-col overflow-x-clip bg-white text-slate-950 selection:bg-red-600 selection:text-white">
        <AdminHeader user={userProfile} sessionManagementEnabled={!deviceLinkRequired} />
        <div className="flex flex-1 relative items-start">
          <AdminSidebar deviceLinkRequired={deviceLinkRequired} />
          <main className="flex-1 min-w-0 relative bg-white min-h-[calc(100vh-4rem)]">
            <CyberGridBackdrop dense className="opacity-80" />
            <Suspense fallback={null}>
              <AdminTransitionLoader />
            </Suspense>
            <div className="relative z-10 max-w-[1600px] mx-auto">{children}</div>
          </main>
        </div>
      </div>
    </AdminModeProvider>
  );
}