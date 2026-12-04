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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">
            ACCOUNT // IDENTITY
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">
            Personal Information
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage the information connected to your account.
          </p>
        </div>
        <Button asChild variant="outline" className="rounded-xl">
          <Link href="/account">
            <ArrowLeft className="mr-2 h-4 w-4" /> Back to Profile
          </Link>
        </Button>
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 bg-slate-50/70 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-2">
            <UserRound className="h-4 w-4 text-slate-500" />
            <h2 className="text-sm font-bold text-slate-900">Name Settings</h2>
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

      <section className="space-y-3">
        <div>
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-slate-500" />
            <h2 className="text-sm font-bold text-slate-900">Contact Information</h2>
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
