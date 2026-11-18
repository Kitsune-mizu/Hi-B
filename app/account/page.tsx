import { createClient } from "@/lib/supabase/server";
import { UnifiedProfile } from "@/components/account/unified-profile";
import { redirect } from "next/navigation";

export const metadata = {
  title: "My Profile | Hikaru Bouken",
  description: "Manage your account profile",
};

export default async function AccountPage() {
  const supabase = await createClient();

  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  if (!authUser) {
    redirect("/auth/login");
  }

  const { data: profile } = await supabase
    .from("users")
    .select(`
      id,
      name,
      email,
      phone,
      address,
      city,
      state,
      province,
      district,
      subdistrict,
      street,
      postal_code,
      country,
      role,
      created_at,
      updated_at
    `)
    .eq("id", authUser.id)
    .single();

  const user = {
    ...profile,
    email: authUser.email || null,
    last_sign_in_at: authUser.last_sign_in_at || null,
    postalCode: profile?.postal_code || null, // Map snake_case to camelCase
    name: authUser.user_metadata?.name || profile?.name || "",
    id: profile?.id || authUser.id,
    phone: profile?.phone || null,
    address: profile?.address || null,
    city: profile?.city || null,
    state: profile?.state || null,
    province: profile?.province || null,
    district: profile?.district || null,
    subdistrict: profile?.subdistrict || null,
    street: profile?.street || null,
    country: profile?.country || null,
    role: profile?.role || "customer",
    created_at: profile?.created_at || new Date().toISOString(),
    updated_at: profile?.updated_at || new Date().toISOString(),
  };

  return (
    <div>
      {/* Title Header - Disesuaikan menjadi format | TEXT UPPERCASE / text jepang */}
      <h1 className="font-heading text-3xl font-bold mb-8 flex items-center uppercase">
        <span className="text-red-600 mr-2 select-none normal-case">|</span>
        MY PROFILE <span className="text-red-600 mx-2 font-bold normal-case">/</span> <span className="normal-case text-2xl font-bold text-slate-700">マイプロフィール</span>
      </h1>
      <UnifiedProfile user={user} />
    </div>
  );
}
