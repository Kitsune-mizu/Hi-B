import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { AddressForm } from "@/components/account/address-form";
import { Button } from "@/components/ui/button";
import {
  getLegacyAddress,
  parseAddressEntry,
  type AddressEntryRow,
  type AddressRecord,
} from "@/lib/account/address-utils";

export const metadata = {
  title: "Edit Shipping Address | Hikaru Bouken",
  description: "Edit a saved shipping address",
};

export default async function EditAddressPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/auth/login?redirect=/account/addresses");

  let address: AddressRecord | null = null;

  if (id === "legacy") {
    const { data: profile } = await supabase
      .from("users")
      .select("name, phone, address, street, subdistrict, district, city, province, postal_code, country")
      .eq("id", user.id)
      .maybeSingle();

    address = getLegacyAddress(profile);
  } else {
    const { data: row } = await supabase
      .from("user_profile_entries")
      .select("id, entry_value, label, is_primary")
      .eq("id", id)
      .eq("user_id", user.id)
      .eq("entry_type", "address")
      .maybeSingle();

    address = row ? parseAddressEntry(row as AddressEntryRow) : null;
  }

  if (!address) notFound();

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className="h-0.5 w-6 rounded-full bg-red-600" />
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.25em] text-slate-400">
              USR-DELIVERY // UPDATE
            </span>
            <span className="inline-flex items-center gap-1 rounded bg-[#FFE600] px-1.5 py-0.5 font-mono text-[9px] font-black uppercase tracking-wider text-slate-950 shadow-xs">
              EDIT
            </span>
          </div>
          <h1 className="mb-2 flex flex-wrap items-baseline gap-y-1 font-heading text-2xl font-bold uppercase sm:text-3xl">
            <span className="mr-2 select-none normal-case text-red-600">|</span>
            <span>EDIT SHIPPING ADDRESS</span>
            <span className="mx-2 font-bold normal-case text-red-600">/</span>
            <span className="text-lg font-bold normal-case text-slate-700 sm:text-2xl">
              配送先編集
            </span>
          </h1>
          <p className="pl-4 text-xs font-medium uppercase tracking-wider text-slate-400">
            Update the recipient and delivery details
          </p>
        </div>
        <Button
          asChild
          variant="outline"
          className="h-10 w-full rounded-full border-slate-200 bg-white px-5 text-xs font-bold uppercase tracking-wider text-slate-800 shadow-2xs hover:border-slate-300 hover:bg-slate-100 hover:text-slate-950 sm:h-9 sm:w-auto"
        >
          <Link href="/account/addresses">
            <ArrowLeft className="mr-1.5 h-3.5 w-3.5" /> Addresses
          </Link>
        </Button>
      </div>

      <section className="relative overflow-hidden rounded-2xl border border-slate-200/60 bg-white p-5 shadow-sm sm:p-6">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-6 top-0 h-[2px] w-12 select-none bg-red-600"
        />
        <AddressForm mode="edit" initialAddress={address} />
      </section>
    </div>
  );
}