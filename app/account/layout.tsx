import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getTrustedUserRole } from "@/lib/supabase/user-role";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { CyberGridBackdrop, CyberHudLines, HankoStamp } from "@/components/ui/neo-tokyo-accents";

export default async function AccountLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();

  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  if (!authUser) {
    redirect("/auth/login?redirect=/account");
  }

  // Redirect admins using the canonical profile role.
  const userRole = await getTrustedUserRole(supabase, authUser.id).catch((error) => {
    console.error("[AccountLayout] Role lookup unavailable:", error);
    return null;
  });

  if (userRole === "admin") {
    redirect("/admin/dashboard");
  }

  // Get cart count
  const { count: cartCount } = await supabase
    .from("cart")
    .select("id", { count: "exact", head: true })
    .eq("user_id", authUser.id);

  return (
    <div className="flex min-h-screen flex-col">
      <Header cartCount={cartCount || 0} />
      <main className="flex-1 relative overflow-hidden bg-slate-50/35">
        <CyberGridBackdrop />
        <CyberHudLines code="ACCOUNT // USER-HUB" japaneseTag="アカウント" />

        {/* Background Kanji Watermarks & Hanko Stamp */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 overflow-hidden z-0"
        >
          <span className="absolute -right-6 top-8 text-[200px] font-black text-slate-200/45 leading-none tracking-tighter">
            冒険者
          </span>
          <span className="absolute -left-10 bottom-16 text-[190px] font-black text-slate-200/35 leading-none tracking-tighter">
            記録
          </span>
          <div className="hidden xl:block absolute right-10 top-10">
            <HankoStamp
              topChar="会員"
              bottomChar="認証"
              subLabel="HUB.ID"
              className="-rotate-6 bg-white/80"
            />
          </div>
        </div>

        <div className="container mx-auto px-4 py-8 relative z-10">
          {children}
        </div>
      </main>
      <Footer />
    </div>
  );
}