import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { redirect } from "next/navigation";
import { SettingsContent } from "@/components/account/settings-content";

export const metadata = {
  title: "Settings | Hikaru Bouken",
  description: "Manage your account settings and payment methods",
};

export default async function CustomerSettingsPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  // Fetch payment methods server-side
  const { data: paymentMethods } = await supabase
    .from("payment_methods")
    .select(`
      id,
      user_id,
      method_type,
      card_number,
      card_holder,
      card_brand,
      expiry_date,
      is_default,
      is_active,
      created_at,
      updated_at
    `)
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  // Fetch user profile and login history server-side using admin client to bypass RLS
  const adminSupabase = createAdminClient();

  // Fetch user profile to get name from database
  const { data: userProfile } = await adminSupabase
    .from("users")
    .select(`
      name,
      phone,
      address
    `)
    .eq("id", user.id)
    .single();

  // UPDATE 2: Mengoptimalkan debugging penangkapan loginHistoryError untuk visualisasi log server
  const {
    data: loginHistory,
    error: loginHistoryError,
  } = await adminSupabase
    .from("login_history")
    .select(`
      id,
      created_at
    `)
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(5);


  // Fetch password history server-side using admin client (only latest 1)
  const {
    data: passwordHistory,
    error: passwordHistoryError,
  } = await adminSupabase
    .from("password_history")
    .select(`
      id,
      created_at
    `)
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(1);


  return (
    <div className="max-w-4xl mx-auto py-4 px-2">
      {/* Title Header */}
      <div className="mb-8">
        <h1 className="font-heading text-3xl font-bold mb-2 flex items-center uppercase">
          <span className="text-red-600 mr-2 select-none normal-case">|</span>
          SETTINGS <span className="text-red-600 mx-2 font-bold normal-case">/</span> <span className="normal-case text-2xl font-bold text-slate-700">設定</span>
        </h1>
        <p className="text-xs font-medium text-slate-400 uppercase tracking-wider pl-4">
          Manage your account settings and payment methods.
        </p>
      </div>

      <SettingsContent
        initialUser={user}
        userProfile={userProfile}
        initialPaymentMethods={paymentMethods || []}
        loginHistory={loginHistory || []}
        passwordHistory={passwordHistory || []}
      />
    </div>
  );
}