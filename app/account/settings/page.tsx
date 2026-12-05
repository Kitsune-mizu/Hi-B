import { createClient, createAdminClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { SettingsContent } from "@/components/account/settings-content";
import { USER_ROLES } from "@/lib/constants";
import type { CustomerNotificationPreferences } from "@/app/actions/account-settings";

export const metadata = {
  title: "Settings | Hikaru Bouken",
  description: "Manage your customer account settings, notifications, sessions, and security preferences",
};

export default async function CustomerSettingsPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login?redirect=/account/settings");
  }

  const { data: profile } = await supabase
    .from("users")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.role !== USER_ROLES.CUSTOMER) {
    redirect("/admin/dashboard");
  }

  const adminSupabase = createAdminClient();

  const [loginHistoryRes, passwordHistoryRes, notifSettingsRes] = await Promise.all([
    adminSupabase
      .from("login_history")
      .select("id, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(5),
    adminSupabase
      .from("password_history")
      .select("id, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1),
    supabase
      .from("notification_settings")
      .select("app_new_order, app_low_stock, app_product_update")
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);

  const rawNotif = notifSettingsRes.data;
  const initialPreferences: CustomerNotificationPreferences = {
    orderUpdates: rawNotif?.app_new_order ?? true,
    restockAlerts: rawNotif?.app_low_stock ?? true,
    productDrops: rawNotif?.app_product_update ?? true,
  };

  return (
    <div className="mx-auto w-full max-w-4xl py-2 sm:py-4">
      <div className="mb-6 sm:mb-8">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <span className="h-0.5 w-6 rounded-full bg-red-600" />
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.25em] text-slate-400">
            SYS-CONFIG // SECURITY
          </span>
          <span className="inline-flex items-center gap-1 rounded bg-[#FFE600] px-1.5 py-0.5 font-mono text-[9px] font-black uppercase tracking-wider text-slate-950 shadow-xs">
            VAULT
          </span>
        </div>
        <h1 className="mb-2 flex flex-wrap items-baseline gap-y-1 font-heading text-2xl font-bold uppercase sm:text-3xl">
          <span className="mr-2 select-none normal-case text-red-600">|</span>
          <span>SETTINGS</span>
          <span className="mx-2 font-bold normal-case text-red-600">/</span>
          <span className="text-lg font-bold normal-case text-slate-700 sm:text-2xl">
            設定
          </span>
        </h1>
        <p className="pl-4 text-xs font-medium uppercase tracking-wider text-slate-400">
          Manage your account settings, notification alerts, active sessions, and security.
        </p>
      </div>

      <SettingsContent
        initialUser={user}
        loginHistory={loginHistoryRes.data || []}
        passwordHistory={passwordHistoryRes.data || []}
        initialPreferences={initialPreferences}
      />
    </div>
  );
}