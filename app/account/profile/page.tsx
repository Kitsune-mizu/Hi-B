import { redirect } from "next/navigation";
import { ArrowLeft, Mail, UserRound } from "lucide-react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PersonalNameForm } from "@/components/account/personal-name-form";
import { SensitiveFieldEditor } from "@/components/account/sensitive-field-editor";
import { Button } from "@/components/ui/button";

export const metadata = {
  title: "Personal Information | Hikaru Bouken",
  description: "Manage your personal account information",
};

export default async function PersonalInformationPage() {
  const supabase = await createClient();
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  if (!authUser) redirect("/auth/login?redirect=/account/profile");

  const { data: profile } = await supabase
    .from("users")
    .select("name, email, phone")
    .eq("id", authUser.id)
    .maybeSingle();

  const fullName =
    profile?.name?.trim() || String(authUser.user_metadata?.name || "").trim();
  const displayName =
    String(authUser.user_metadata?.display_name || "").trim() ||
    fullName ||
    authUser.email?.split("@")[0] ||
    "";
  const phone =
    profile?.phone ||
    (typeof authUser.user_metadata?.phone === "string"
      ? authUser.user_metadata.phone
      : "");

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className="h-0.5 w-6 rounded-full bg-red-600" />
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.25em] text-slate-400">
              USR-IDENTITY // PROFILE
            </span>
            <span className="inline-flex items-center gap-1 rounded bg-[#FFE600] px-1.5 py-0.5 font-mono text-[9px] font-black uppercase tracking-wider text-slate-950 shadow-xs">
              ACCOUNT
            </span>
          </div>
          <h1 className="mb-2 flex flex-wrap items-baseline gap-y-1 font-heading text-2xl font-bold uppercase sm:text-3xl">
            <span className="mr-2 select-none normal-case text-red-600">|</span>
            <span>PERSONAL INFORMATION</span>
            <span className="mx-2 font-bold normal-case text-red-600">/</span>
            <span className="text-lg font-bold normal-case text-slate-700 sm:text-2xl">
              個人情報
            </span>
          </h1>
          <p className="pl-4 text-xs font-medium uppercase tracking-wider text-slate-400">
            Manage the information connected to your account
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

      <section className="relative overflow-hidden rounded-2xl border border-slate-200/60 bg-white shadow-sm">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-6 top-0 h-[2px] w-12 select-none bg-red-600"
        />
        <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-1.5">
            <UserRound className="h-4 w-4 shrink-0 text-slate-400" />
            <h2 className="flex flex-wrap items-center text-xs font-black uppercase tracking-tight text-slate-900">
              NAME SETTINGS
              <span className="mx-1.5 font-bold normal-case text-red-600">/</span>
              <span className="font-bold normal-case text-slate-500">氏名設定</span>
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Full Name is saved to your profile. Display Name appears in the header and profile identity.
          </p>
        </div>
        <div className="p-5 sm:p-6">
          <PersonalNameForm
            initialFullName={fullName}
            initialDisplayName={displayName}
          />
        </div>
      </section>

      <section className="space-y-3 pt-1">
        <div>
          <div className="flex items-center gap-1.5">
            <Mail className="h-4 w-4 shrink-0 text-slate-400" />
            <h2 className="flex flex-wrap items-center text-xs font-black uppercase tracking-tight text-slate-900">
              CONTACT INFORMATION
              <span className="mx-1.5 font-bold normal-case text-red-600">/</span>
              <span className="font-bold normal-case text-slate-500">連絡先セキュリティ</span>
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Confirm your current password before changing either field. Three incorrect attempts lock both editors for 30 minutes.
          </p>
        </div>
        <SensitiveFieldEditor
          key={"email:" + (authUser.email || profile?.email || "")}
          field="email"
          label="Email Address"
          value={authUser.email || profile?.email || ""}
        />
        <SensitiveFieldEditor
          key={"phone:" + phone}
          field="phone"
          label="Phone Number"
          value={phone}
        />
      </section>
    </div>
  );
}