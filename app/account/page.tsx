import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, CreditCard, MapPin, Plus, UserRound } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { ProfileIdentityHeader } from "@/components/account/profile-identity-header";
import { maskEmail, maskPhone } from "@/lib/account/mask-contact";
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
  const rawEmail = authUser.email || profile?.email || "";
  const maskedContactPreview = profilePhone
    ? maskPhone(profilePhone)
    : rawEmail
      ? maskEmail(rawEmail)
      : "No contact info";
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
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <div>
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <span className="h-0.5 w-6 rounded-full bg-red-600" />
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.25em] text-slate-400">
            USR-PROFILE // INDEX
          </span>
          <span className="inline-flex items-center gap-1 rounded bg-[#FFE600] px-1.5 py-0.5 font-mono text-[9px] font-black uppercase tracking-wider text-slate-950 shadow-xs">
            ID-CARD
          </span>
        </div>
        <h1 className="mb-2 flex flex-wrap items-baseline gap-y-1 font-heading text-2xl font-bold uppercase sm:text-3xl">
          <span className="mr-2 select-none normal-case text-red-600">|</span>
          <span>MY PROFILE</span>
          <span className="mx-2 font-bold normal-case text-red-600">/</span>
          <span className="text-lg font-bold normal-case text-slate-700 sm:text-2xl">
            マイプロフィール
          </span>
        </h1>
        <p className="pl-4 text-xs font-medium uppercase tracking-wider text-slate-400">
          Manage your personal identity, shipping destinations, and payment methods
        </p>
      </div>

      <ProfileIdentityHeader
        fullName={fullName}
        displayName={displayName}
        email={rawEmail}
      />

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {/* Card 1: Personal Information */}
        <Link
          href="/account/profile"
          className="group relative flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/60 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-6 top-0 h-[2px] w-12 select-none bg-red-600"
          />
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/70 bg-slate-50 text-slate-700 transition-colors group-hover:border-red-200 group-hover:bg-red-50/40 group-hover:text-red-600">
                <UserRound className="h-4 w-4" />
              </div>
              <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-slate-600">
                IDENTITY
              </span>
            </div>

            <h2 className="mt-4 flex flex-wrap items-center text-xs font-black uppercase tracking-tight text-slate-950">
              PERSONAL INFO
              <span className="mx-1.5 font-bold normal-case text-red-600">/</span>
              <span className="font-bold normal-case text-slate-500">個人情報</span>
            </h2>

            <p className="mt-2 truncate text-xs font-semibold text-slate-800">
              {fullName || "Add your full name"}
            </p>
            <p className="mt-0.5 truncate font-mono text-[11px] text-slate-500">
              {maskedContactPreview}
            </p>
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-600 transition-colors group-hover:text-slate-950">
            <span>Manage Identity</span>
            <ArrowRight className="h-3.5 w-3.5 text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-red-600" />
          </div>
        </Link>

        {/* Card 2: Shipping Address */}
        <Link
          href={addresses.length ? "/account/addresses" : "/account/addresses/new"}
          className="group relative flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/60 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-6 top-0 h-[2px] w-12 select-none bg-red-600"
          />
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/70 bg-slate-50 text-slate-700 transition-colors group-hover:border-red-200 group-hover:bg-red-50/40 group-hover:text-red-600">
                <MapPin className="h-4 w-4" />
              </div>
              {defaultAddress ? (
                <span className="rounded bg-[#FFE600] px-2 py-0.5 font-mono text-[9px] font-black uppercase tracking-wider text-slate-950">
                  {defaultAddress.label}
                </span>
              ) : (
                <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-slate-500">
                  UNSET
                </span>
              )}
            </div>

            <h2 className="mt-4 flex flex-wrap items-center text-xs font-black uppercase tracking-tight text-slate-950">
              SHIPPING ADDRESS
              <span className="mx-1.5 font-bold normal-case text-red-600">/</span>
              <span className="font-bold normal-case text-slate-500">配送先住所</span>
            </h2>

            <p className="mt-2 text-xs font-semibold text-slate-800">
              {addresses.length
                ? `${addresses.length} saved address${addresses.length === 1 ? "" : "es"}`
                : "No shipping address yet"}
            </p>
            <p className="mt-0.5 truncate text-[11px] text-slate-500">
              {defaultAddress?.street || "Add a destination for faster checkout"}
            </p>
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-600 transition-colors group-hover:text-slate-950">
            <span>{addresses.length ? "Manage Addresses" : "Add Address"}</span>
            {addresses.length ? (
              <ArrowRight className="h-3.5 w-3.5 text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-red-600" />
            ) : (
              <Plus className="h-3.5 w-3.5 text-slate-400 transition-colors group-hover:text-red-600" />
            )}
          </div>
        </Link>

        {/* Card 3: Payment Methods */}
        <Link
          href="/account/payment-methods"
          className="group relative flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/60 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md sm:col-span-2 lg:col-span-1"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-6 top-0 h-[2px] w-12 select-none bg-red-600"
          />
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/70 bg-slate-50 text-slate-700 transition-colors group-hover:border-red-200 group-hover:bg-red-50/40 group-hover:text-red-600">
                <CreditCard className="h-4 w-4" />
              </div>
              {defaultPaymentMethod?.card_brand ? (
                <span className="rounded bg-[#FFE600] px-2 py-0.5 font-mono text-[9px] font-black uppercase tracking-wider text-slate-950">
                  {defaultPaymentMethod.card_brand} •••• {defaultPaymentMethod.card_number?.slice(-4) ?? "----"}
                </span>
              ) : (
                <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-slate-500">
                  UNSET
                </span>
              )}
            </div>

            <h2 className="mt-4 flex flex-wrap items-center text-xs font-black uppercase tracking-tight text-slate-950">
              PAYMENT METHODS
              <span className="mx-1.5 font-bold normal-case text-red-600">/</span>
              <span className="font-bold normal-case text-slate-500">決済方法</span>
            </h2>

            <p className="mt-2 text-xs font-semibold text-slate-800">
              {savedMethods.length > 0
                ? `${savedMethods.length} saved card${savedMethods.length === 1 ? "" : "s"}`
                : "No payment card yet"}
            </p>
            <p className="mt-0.5 truncate text-[11px] text-slate-500">
              {savedMethods.length > 0
                ? "Default card ready for checkout"
                : "Save a payment card for checkout"}
            </p>
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-600 transition-colors group-hover:text-slate-950">
            <span>{savedMethods.length > 0 ? "Manage Cards" : "Add Card"}</span>
            {savedMethods.length > 0 ? (
              <ArrowRight className="h-3.5 w-3.5 text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-red-600" />
            ) : (
              <Plus className="h-3.5 w-3.5 text-slate-400 transition-colors group-hover:text-red-600" />
            )}
          </div>
        </Link>
      </section>
    </div>
  );
}