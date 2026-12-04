import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, MapPin, Plus, UserRound } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { ProfileIdentityHeader } from "@/components/account/profile-identity-header";
import {
  getLegacyAddress,
  parseAddressEntry,
  type AddressEntryRow,
} from "@/lib/account/address-utils";

export const metadata = {
  title: "My Profile | Hikaru Bouken",
  description: "Manage your account profile",
};

export default async function AccountPage() {
  const supabase = await createClient();
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  if (!authUser) redirect("/auth/login?redirect=/account");

  const [{ data: profile }, { data: addressRows }] = await Promise.all([
    supabase
      .from("users")
      .select("id, name, email, phone, address, street, subdistrict, district, city, province, postal_code, country, role")
      .eq("id", authUser.id)
      .maybeSingle(),
    supabase
      .from("user_profile_entries")
      .select("id, entry_value, label, is_primary")
      .eq("user_id", authUser.id)
      .eq("entry_type", "address")
      .order("created_at", { ascending: true }),
  ]);

  const fullName =
    profile?.name?.trim() || String(authUser.user_metadata?.name || "").trim();
  const profilePhone = profile?.phone || "";
  const displayName =
    String(authUser.user_metadata?.display_name || "").trim() ||
    fullName ||
    authUser.email?.split("@")[0] ||
    "User";
  const addresses =
    addressRows?.length
      ? addressRows.map((row) => parseAddressEntry(row as AddressEntryRow))
      : [getLegacyAddress(profile)].filter((address) => address !== null);
  const defaultAddress = addresses.find((address) => address.isDefault) || addresses[0];

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8">
      <div className="mb-2">
        <div className="mb-2 flex items-center gap-2">
          <span className="h-0.5 w-6 rounded-full bg-red-600" />
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.25em] text-slate-400">
            USR-PROFILE // INDEX
          </span>
          <span className="rounded bg-[#FFE600] px-1.5 py-0.5 font-mono text-[9px] font-black uppercase tracking-wider text-slate-950">
            ID-CARD
          </span>
        </div>
        <h1 className="flex items-center font-heading text-3xl font-bold uppercase">
          <span className="mr-2 select-none text-red-600">|</span>
          MY PROFILE
          <span className="mx-2 font-bold normal-case text-red-600">/</span>
          <span className="text-2xl font-bold normal-case text-slate-700">マイプロフィール</span>
        </h1>
      </div>

      <ProfileIdentityHeader
        fullName={fullName}
        displayName={displayName}
        email={authUser.email || profile?.email || ""}
      />

      <section className="grid gap-4">
        <Link
          href="/account/profile"
          className="group flex w-full items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all duration-200 hover:border-slate-300 hover:shadow-md sm:p-6"
        >
          <div className="flex min-w-0 items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 transition-colors group-hover:bg-slate-200">
              <UserRound className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-950 sm:text-base">
                Personal Information
              </h2>
              <p className="mt-1 truncate text-xs text-slate-500">
                {[fullName || "Add your full name", authUser.email || "No email", profilePhone || "No phone number"].join(" · ")}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Manage your name, display name, email, and phone number.
              </p>
            </div>
          </div>
          <ArrowRight className="h-5 w-5 shrink-0 text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-slate-900" />
        </Link>

        <Link
          href={addresses.length ? "/account/addresses" : "/account/addresses/new"}
          className="group flex w-full items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all duration-200 hover:border-slate-300 hover:shadow-md sm:p-6"
        >
          {addresses.length ? (
            <>
              <div className="flex min-w-0 items-center gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 transition-colors group-hover:bg-slate-200">
                  <MapPin className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-slate-950 sm:text-base">
                    Shipping Address
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    {addresses.length} saved address{addresses.length === 1 ? "" : "es"}
                    {defaultAddress ? " · Default: " + defaultAddress.label : ""}
                  </p>
                  <p className="mt-1 truncate whitespace-pre-line text-xs text-slate-400">
                    {defaultAddress?.street || "Manage your saved shipping addresses."}
                  </p>
                </div>
              </div>
              <ArrowRight className="h-5 w-5 shrink-0 text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-slate-900" />
            </>
          ) : (
            <div className="flex min-h-24 w-full flex-col items-center justify-center gap-2 text-center">
              <span className="flex h-11 w-11 items-center justify-center rounded-full border border-dashed border-slate-300 bg-slate-50 text-slate-500 transition-colors group-hover:border-slate-500 group-hover:text-slate-900">
                <Plus className="h-5 w-5" />
              </span>
              <span className="text-sm font-bold text-slate-900">Add Shipping Address</span>
              <span className="text-xs text-slate-400">No address saved yet</span>
            </div>
          )}
        </Link>
      </section>
    </div>
  );
}
