import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { AddressesList } from "@/components/account/addresses-list";
import {
  getLegacyAddress,
  parseAddressEntry,
  type AddressEntryRow,
} from "@/lib/account/address-utils";

export const metadata = {
  title: "Shipping Addresses | Hikaru Bouken",
  description: "Manage your saved shipping addresses",
};

export default async function AddressesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/auth/login?redirect=/account/addresses");

  const [{ data: rows }, { data: profile }] = await Promise.all([
    supabase
      .from("user_profile_entries")
      .select("id, entry_value, label, is_primary, created_at")
      .eq("user_id", user.id)
      .eq("entry_type", "address")
      .order("created_at", { ascending: true }),
    supabase
      .from("users")
      .select("name, phone, address, street, subdistrict, district, city, province, postal_code, country")
      .eq("id", user.id)
      .maybeSingle(),
  ]);

  const addresses = rows?.length
    ? rows.map((row) => parseAddressEntry(row as AddressEntryRow))
    : [getLegacyAddress(profile)].filter((address) => address !== null);

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">
            ACCOUNT // DELIVERY
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">
            Shipping Addresses
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Save and manage multiple delivery destinations.
          </p>
        </div>
        <Button asChild variant="outline" className="rounded-xl">
          <Link href="/account">
            <ArrowLeft className="mr-2 h-4 w-4" /> Back to Profile
          </Link>
        </Button>
      </div>
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <AddressesList addresses={addresses} />
      </section>
    </div>
  );
}
