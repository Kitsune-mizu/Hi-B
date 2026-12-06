import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, CreditCard } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { ProfilePaymentMethods } from "@/components/account/profile-payment-methods";

export const metadata = {
  title: "Payment Methods | Hikaru Bouken",
  description: "Manage your saved payment methods",
};

export default async function ProfilePaymentMethodsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/auth/login?redirect=/account/payment-methods");

  const { data: paymentMethods } = await supabase
    .from("saved_payment_methods")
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

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className="h-0.5 w-6 rounded-full bg-red-600" />
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.25em] text-slate-400">
              USR-BILLING // CARDS
            </span>
            <span className="inline-flex items-center gap-1 rounded bg-[#FFE600] px-1.5 py-0.5 font-mono text-[9px] font-black uppercase tracking-wider text-slate-950 shadow-xs">
              VAULT
            </span>
          </div>
          <h1 className="mb-2 flex flex-wrap items-baseline gap-y-1 font-heading text-2xl font-bold uppercase sm:text-3xl">
            <span className="mr-2 select-none normal-case text-red-600">|</span>
            <span>PAYMENT METHODS</span>
            <span className="mx-2 font-bold normal-case text-red-600">/</span>
            <span className="text-lg font-bold normal-case text-slate-700 sm:text-2xl">
              決済方法
            </span>
          </h1>
          <p className="pl-4 text-xs font-medium uppercase tracking-wider text-slate-400">
            Manage your saved cards for faster checkout
          </p>
        </div>
        <Button
          asChild
          variant="outline"
          className="h-10 w-full rounded-full border-slate-200 bg-white px-5 text-xs font-bold uppercase tracking-wider text-slate-800 shadow-2xs hover:border-slate-300 hover:bg-slate-100 hover:text-slate-950 sm:h-9 sm:w-auto"
        >
          <Link href="/account">
            <ArrowLeft className="mr-1.5 h-3.5 w-3.5" /> Back to Profile
          </Link>
        </Button>
      </div>

      <section className="relative overflow-hidden rounded-2xl border border-slate-200/60 bg-white p-5 shadow-sm sm:p-6">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-6 top-0 h-[2px] w-12 select-none bg-red-600"
        />
        <div className="mb-4 flex items-center gap-1.5 border-b border-slate-100 pb-4">
          <CreditCard className="h-4 w-4 shrink-0 text-slate-400" />
          <h2 className="flex flex-wrap items-center text-xs font-black uppercase tracking-tight text-slate-900">
            PAYMENT METHODS
            <span className="mx-1.5 font-bold normal-case text-red-600">/</span>
            <span className="font-bold normal-case text-slate-500">決済方法</span>
          </h2>
        </div>
        <ProfilePaymentMethods initialPaymentMethods={paymentMethods || []} />
      </section>
    </div>
  );
}