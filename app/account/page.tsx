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
    .maybeSingle();

  const user = {
    ...profile,
    id: profile?.id || authUser.id,
    email: authUser.email || null,
    name: profile?.name?.trim() || authUser.email?.split("@")[0] || "",
    last_sign_in_at: authUser.last_sign_in_at || null,
    postalCode: profile?.postal_code || null,
    phone: profile?.phone || null,
    address: profile?.address || null,
    city: profile?.city || null,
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
      {/* Title Header */}
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-2">
          <span className="h-0.5 w-6 bg-red-600 rounded-full" />
          <span className="font-mono text-[10px] font-bold tracking-[0.25em] text-slate-400 uppercase">
            USR-PROFILE // INDEX
          </span>
          <span className="inline-flex items-center gap-1 rounded bg-[#FFE600] px-1.5 py-0.5 font-mono text-[9px] font-black tracking-wider text-slate-950 uppercase shadow-xs">
            ID-CARD
          </span>
        </div>
        <h1 className="font-heading text-3xl font-bold flex items-center uppercase">
          <span className="text-red-600 mr-2 select-none normal-case">|</span>
          MY PROFILE <span className="text-red-600 mx-2 font-bold normal-case">/</span>{" "}
          <span className="normal-case text-2xl font-bold text-slate-700">マイプロフィール</span>
        </h1>
      </div>
      <UnifiedProfile user={user} />
    </div>
  );
}