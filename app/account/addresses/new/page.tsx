import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { AddressForm } from "@/components/account/address-form";
import { Button } from "@/components/ui/button";

export const metadata = {
  title: "Add Shipping Address | Hikaru Bouken",
  description: "Add a shipping address to your account",
};

export default async function NewAddressPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/auth/login?redirect=/account/addresses/new");

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">
            ACCOUNT // NEW DESTINATION
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">
            Add Shipping Address
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Add recipient details and the full delivery address.
          </p>
        </div>
        <Button asChild variant="outline" className="rounded-xl">
          <Link href="/account/addresses">
            <ArrowLeft className="mr-2 h-4 w-4" /> Addresses
          </Link>
        </Button>
      </div>
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <AddressForm mode="create" />
      </section>
    </div>
  );
}
