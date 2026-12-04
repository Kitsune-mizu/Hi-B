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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">
            ACCOUNT // DESTINATION
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">
            Edit Shipping Address
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Update the recipient and delivery details.
          </p>
        </div>
        <Button asChild variant="outline" className="rounded-xl">
          <Link href="/account/addresses">
            <ArrowLeft className="mr-2 h-4 w-4" /> Addresses
          </Link>
        </Button>
      </div>
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <AddressForm mode="edit" initialAddress={address} />
      </section>
    </div>
  );
}
