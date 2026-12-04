import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, CreditCard, MapPin, Plus, UserRound } from "lucide-react";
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

  const [{ data: profile }, { data: addressRows }, { data: paymentMethods }] =
    await Promise.all([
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
      supabase
        .from("saved_payment_methods")
        .select("id, card_brand, card_number, is_default")
        .eq("user_id", authUser.id)
        .order("created_at", { ascending: false }),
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
  const savedMethods = paymentMethods || [];
  const defaultPaymentMethod =
    savedMethods.find((method) => method.is_default) || savedMethods[0];

  return (
    <div className="mx-auto w-full max-w-4xl space-y-8">
      <div>
        <div className="mb-2 flex items-center gap-2">
          <span className="h-0.5 w-6 rounded-full bg-red-600" />
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.25em] text-slate-400">
            USR-PROFILE // INDEX
          </span>
          <span className="inline-flex items-center gap-1 rounded bg-[#FFE600] px-1.5 py-0.5 font-mono text-[9px] font-black uppercase tracking-wider text-slate-950 shadow-xs">
            ID-CARD
          </span>
        </div>
        <h1 className="mb-2 flex items-center font-heading text-3xl font-bold uppercase">
          <span className="mr-2 select-none normal-case text-red-600">|</span>
          MY PROFILE
          <span className="mx-2 font-bold normal-case text-red-600">/</span>
          <span className="text-2xl font-bold normal-case text-slate-700">マイプロフィール</span>
        </h1>
        <p className="pl-4 text-xs font-medium uppercase tracking-wider text-slate-400">
          Manage your personal identity, shipping destinations, and payment methods
        </p>
      </div>

      <ProfileIdentityHeader
        fullName={fullName}
        displayName={displayName}
        email={authUser.email || profile?.email || ""}
      />

      <section className="grid gap-4">
        <Link
          href="/account/profile"
          className="group relative flex w-full items-center justify-between gap-4 overflow-hidden rounded-2xl border border-slate-200/60 bg-white p-5 shadow-sm transition-all duration-200 hover:border-slate-300 hover:shadow-md sm:p-6"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-6 top-0 h-[2px] w-12 select-none bg-red-600"
          />
          <div className="flex min-w-0 items-center gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200/70 bg-slate-50 text-slate-700 transition-colors group-hover:border-red-200 group-hover:bg-red-50/40 group-hover:text-red-600">
              <UserRound className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="flex items-center text-xs font-black uppercase tracking-tight text-slate-950 sm:text-sm">
                PERSONAL INFORMATION
                <span className="mx-1.5 font-bold normal-case text-red-600">/</span>
                <span className="font-bold normal-case text-slate-500">個人情報</span>
              </h2>
              <p className="mt-1 truncate text-xs font-medium text-slate-600">
                {[fullName || "Add your full name", authUser.email || "No email", profilePhone || "No phone number"].join(" · ")}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Manage your name, display name, email, and phone number.
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-slate-950" />
        </Link>

        <Link
          href={addresses.length ? "/account/addresses" : "/account/addresses/new"}
          className="group relative flex w-full items-center justify-between gap-4 overflow-hidden rounded-2xl border border-slate-200/60 bg-white p-5 shadow-sm transition-all duration-200 hover:border-slate-300 hover:shadow-md sm:p-6"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-6 top-0 h-[2px] w-12 select-none bg-red-600"
          />
          {addresses.length ? (
            <>
              <div className="flex min-w-0 items-center gap-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200/70 bg-slate-50 text-slate-700 transition-colors group-hover:border-red-200 group-hover:bg-red-50/40 group-hover:text-red-600">
                  <MapPin className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="flex items-center text-xs font-black uppercase tracking-tight text-slate-950 sm:text-sm">
                      SHIPPING ADDRESS
                      <span className="mx-1.5 font-bold normal-case text-red-600">/</span>
                      <span className="font-bold normal-case text-slate-500">配送先住所</span>
                    </h2>
                    {defaultAddress && (
                      <span className="rounded bg-[#FFE600] px-1.5 py-0.5 font-mono text-[9px] font-black uppercase tracking-wider text-slate-950">
                        {defaultAddress.label}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs font-medium text-slate-600">
                    {addresses.length} saved address{addresses.length === 1 ? "" : "es"}
                  </p>
                  <p className="mt-0.5 truncate whitespace-pre-line text-[11px] text-slate-400">
                    {defaultAddress?.street || "Manage your saved shipping addresses."}
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-slate-950" />
            </>
          ) : (
            <div className="flex min-h-24 w-full flex-col items-center justify-center gap-2 text-center">
              <span className="flex h-11 w-11 items-center justify-center rounded-full border border-dashed border-slate-300 bg-slate-50/80 text-slate-500 transition-colors group-hover:border-red-300 group-hover:bg-red-50/40 group-hover:text-red-600">
                <Plus className="h-5 w-5" />
              </span>
              <span className="text-xs font-black uppercase tracking-wider text-slate-900">
                ADD SHIPPING ADDRESS{" "}
                <span className="mx-1 font-bold normal-case text-red-600">/</span>
                <span className="font-bold normal-case text-slate-500">配送先登録</span>
              </span>
              <span className="text-[11px] text-slate-400">No shipping address saved yet</span>
            </div>
          )}
        </Link>

        <Link
          href="/account/payment-methods"
          className="group relative flex w-full items-center justify-between gap-4 overflow-hidden rounded-2xl border border-slate-200/60 bg-white p-5 shadow-sm transition-all duration-200 hover:border-slate-300 hover:shadow-md sm:p-6"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-6 top-0 h-[2px] w-12 select-none bg-red-600"
          />
          <div className="flex min-w-0 items-center gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200/70 bg-slate-50 text-slate-700 transition-colors group-hover:border-red-200 group-hover:bg-red-50/40 group-hover:text-red-600">
              <CreditCard className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="flex items-center text-xs font-black uppercase tracking-tight text-slate-950 sm:text-sm">
                  PAYMENT METHODS
                  <span className="mx-1.5 font-bold normal-case text-red-600">/</span>
                  <span className="font-bold normal-case text-slate-500">決済方法</span>
                </h2>
                {defaultPaymentMethod?.card_brand && (
                  <span className="rounded bg-[#FFE600] px-1.5 py-0.5 font-mono text-[9px] font-black uppercase tracking-wider text-slate-950">
                    {defaultPaymentMethod.card_brand} •••• {defaultPaymentMethod.card_number?.slice(-4) ?? "----"}
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs font-medium text-slate-600">
                {savedMethods.length > 0
                  ? `${savedMethods.length} saved payment method${savedMethods.length === 1 ? "" : "s"}`
                  : "No payment method saved yet"}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Manage your saved payment cards for checkout.
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-slate-950" />
        </Link>
      </section>
    </div>
  );
}