import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Wrench, Mail, Clock, ArrowLeft, ShoppingBag } from "lucide-react";
import {
  CyberGridBackdrop,
  CyberHudLines,
  HankoStamp,
} from "@/components/ui/neo-tokyo-accents";

export const metadata = {
  title: "Contact Support | Hikaru Bouken",
  description: "Customer support portal — currently under construction",
};

export default async function SupportPage() {
  let cartCount = 0;

  try {
    const supabase = await createClient();
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser();

    if (authUser) {
      const { count } = await supabase
        .from("cart")
        .select("id", { count: "exact", head: true })
        .eq("user_id", authUser.id);
      cartCount = count || 0;
    }
  } catch {
    cartCount = 0;
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header cartCount={cartCount} />

      <main className="flex-1 relative overflow-hidden bg-slate-50/35 flex items-center py-12">
        <CyberGridBackdrop />
        <CyberHudLines code="SUPPORT // SYS-CALIBRATION" japaneseTag="準備中" />

        {/* Background Kanji Watermarks & Hanko Stamp */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 overflow-hidden z-0"
        >
          <span className="absolute -right-6 top-8 text-[200px] font-black text-slate-200/45 leading-none tracking-tighter">
            支援
          </span>
          <span className="absolute -left-10 bottom-12 text-[190px] font-black text-slate-200/35 leading-none tracking-tighter">
            調整
          </span>
          <div className="hidden xl:block absolute right-10 top-10">
            <HankoStamp
              topChar="調整"
              bottomChar="中"
              subLabel="DEV.BUILD"
              className="-rotate-6 bg-white/80"
            />
          </div>
        </div>

        <div className="container mx-auto px-4 max-w-2xl relative z-10">
          {/* Page Header */}
          <div className="mb-8">
            <div className="flex items-center gap-2 mb-2">
              <span className="h-0.5 w-6 bg-red-600 rounded-full" />
              <span className="font-mono text-[10px] font-bold tracking-[0.25em] text-slate-400 uppercase">
                SUPPORT-DESK // STATUS
              </span>
            </div>
            <h1 className="font-heading text-3xl font-bold flex flex-wrap items-center uppercase">
              <span className="text-red-600 mr-2 select-none normal-case">|</span>
              CONTACT SUPPORT{" "}
              <span className="text-red-600 mx-2 font-bold normal-case">/</span>{" "}
              <span className="normal-case text-2xl font-bold text-slate-700">
                お問い合わせ
              </span>
            </h1>
          </div>

          {/* Under Construction Card */}
          <Card className="relative border-slate-200/75 shadow-sm rounded-2xl bg-white/95 overflow-hidden">
            {/* Top Red Accent Line & Bottom-Right Corner Bracket */}
            <span
              aria-hidden="true"
              className="pointer-events-none select-none absolute top-0 left-6 h-[2px] w-14 bg-red-600"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none select-none absolute bottom-2.5 right-2.5 h-2.5 w-2.5 border-b-[1.5px] border-r-[1.5px] border-slate-300/80"
            />

            <CardContent className="p-6 sm:p-8 space-y-6">
              {/* Status Pill */}
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 rounded-full border border-red-100 bg-red-50/80 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-red-600">
                  <span className="h-1.5 w-1.5 rounded-full bg-red-600 animate-pulse" />
                  UNDER CONSTRUCTION // 工事中
                </span>
                <span className="font-mono text-[10px] font-bold text-slate-400">
                  MODULE v0.9
                </span>
              </div>

              {/* Icon & Main Copy */}
              <div className="flex flex-col sm:flex-row sm:items-start gap-4">
                <div className="h-12 w-12 rounded-2xl bg-slate-900 text-white flex items-center justify-center shrink-0 shadow-sm">
                  <Wrench className="h-5 w-5 text-red-500" />
                </div>
                <div className="space-y-2 min-w-0">
                  <div className="space-y-1">
                    <h2 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight uppercase leading-snug">
                      Support Terminal Under Construction
                    </h2>
                    <p className="flex items-center gap-1.5 text-sm font-bold text-slate-600">
                      <span className="text-red-600 select-none">/</span>
                      <span>窓口準備中</span>
                    </p>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
                    Our interactive helpdesk and live ticket submission module are
                    currently being calibrated. For urgent order inquiries, you
                    can reach our team directly via email below.
                  </p>
                </div>
              </div>

              {/* Minimal Direct Contact Info */}
              <div className="grid sm:grid-cols-2 gap-3 pt-1">
                <div className="rounded-xl border border-slate-200/70 bg-slate-50/70 p-3.5 flex items-start gap-3">
                  <Mail className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Direct Email
                    </p>
                    <a
                      href="mailto:support@hikarubouken.com"
                      className="text-xs font-bold text-slate-800 hover:text-red-600 transition-colors break-all"
                    >
                      support@hikarubouken.com
                    </a>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200/70 bg-slate-50/70 p-3.5 flex items-start gap-3">
                  <Clock className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Service Hours
                    </p>
                    <p className="text-xs font-bold text-slate-800">
                      Mon – Fri, 09:00 – 17:00
                    </p>
                  </div>
                </div>
              </div>

              {/* Navigation Actions */}
              <div className="flex flex-col sm:flex-row gap-3 pt-2 border-t border-dashed border-slate-100">
                <Button
                  asChild
                  variant="outline"
                  className="flex-1 h-10 rounded-full border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 text-xs font-bold uppercase tracking-wider"
                >
                  <Link href="/">
                    <ArrowLeft className="h-3.5 w-3.5 mr-1.5" />
                    Back to Home
                  </Link>
                </Button>
                <Button
                  asChild
                  className="flex-1 h-10 rounded-full bg-slate-900 text-white hover:bg-slate-800 text-xs font-bold uppercase tracking-wider shadow-sm"
                >
                  <Link href="/products">
                    <ShoppingBag className="h-3.5 w-3.5 mr-1.5" />
                    Continue Shopping
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>

      <Footer />
    </div>
  );
}