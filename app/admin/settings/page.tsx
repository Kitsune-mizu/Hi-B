import { createClient, createAdminClient } from "@/lib/supabase/server";
import { Audiowide } from "next/font/google";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { CyberHudLines, HankoStamp } from "@/components/ui/neo-tokyo-accents";
import { EmptyAccentCard } from "@/components/ui/empty-accent-card";
import {
  AlertCircle,
  ShieldAlert,
  ShieldCheck,
  History,
  Mail,
  Calendar,
} from "lucide-react";

const audiowide = Audiowide({ weight: "400", subsets: ["latin"] });

export default async function AdminSettingsPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const adminSupabase = createAdminClient();

  const { data: loginHistory } = await adminSupabase
    .from("login_history")
    .select(`
      id,
      created_at
    `)
    .eq("user_id", user?.id)
    .order("created_at", { ascending: false })
    .limit(5);

  return (
    <div className="space-y-6 p-6 lg:p-8 select-none relative">
      {/* Architectural Corner Framing Ticks */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-3 left-3 h-3 w-3 border-t border-l border-[#E10600]/80"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-3 right-3 h-3 w-3 border-t border-r border-slate-400/70"
      />

      {/* Endfield Header Banner */}
      <section className="relative overflow-hidden border border-slate-200/90 bg-white/95 p-6 shadow-2xs">
        <CyberHudLines code="SYS // SECTOR.07" japaneseTag="システム設定" hideBottomLeft />
        <span className="absolute -top-[0.5px] left-0 h-[3px] w-24 bg-[#E10600]" />
        <span className="absolute top-2.5 left-3 font-mono text-[10px] font-bold text-[#E10600]">+</span>
        <span className="absolute bottom-2 right-3 font-mono text-[10px] font-bold text-slate-400">+</span>

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2.5">
              <div className="h-0.5 w-8 bg-[#E10600]" />
              <span className="font-mono text-[10px] font-bold tracking-[0.25em] text-slate-400 uppercase">
                CONFIGURATION // SYSTEM PARAMETERS
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <span
                className={`${audiowide.className} bg-[#FFE600] px-2.5 py-1 text-xs tracking-[0.2em] text-black leading-none`}
              >
                07
              </span>
              <h1 className="font-heading text-2xl sm:text-3xl font-black uppercase tracking-tight text-slate-950 flex items-center">
                SETTINGS <span className="text-[#E10600] mx-2 font-bold normal-case">/</span>
                <span className="normal-case text-xl sm:text-2xl font-bold text-slate-600">
                  システム設定
                </span>
              </h1>
            </div>
            <p className="text-[11px] font-mono text-slate-500 uppercase tracking-[0.18em] mt-2">
              ADMINISTRATOR CREDENTIALS &amp; SESSION SECURITY // ACCESS CONTROL
            </p>
          </div>

          <div className="hidden md:flex items-center gap-4 pr-4">
            <div className="flex flex-col items-end gap-1">
              <div className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.24em] text-slate-400 uppercase">
                <span className="h-1.5 w-1.5 bg-[#E10600] animate-pulse" />
                <span>SECURITY // ARMED</span>
              </div>
              <span className="font-mono text-[9px] tracking-[0.2em] text-slate-400/80 uppercase">
                CONFIG.LOG // 管理設定
              </span>
            </div>
            <HankoStamp
              topChar="設定"
              bottomChar="管理"
              subLabel="SYS.07"
              className="-rotate-3 bg-white/95"
            />
          </div>
        </div>
      </section>

      {/* Grid Layout untuk Informasi Akun & Keamanan */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Admin Info */}
        <Card className="relative shadow-2xs border-slate-200/90 rounded-none overflow-hidden bg-white/95">
          <span className="absolute top-0 left-0 h-[3px] w-16 bg-[#E10600]" />
          <CardHeader className="bg-slate-50/70 border-b border-slate-200/80 pb-3 pt-4 px-5">
            <CardTitle className="text-xs font-black text-slate-950 tracking-wider flex items-center uppercase">
              <span
                className={`${audiowide.className} bg-slate-950 text-[#FFE600] text-[9px] px-1.5 py-0.5 mr-2.5`}
              >
                ACC
              </span>
              <ShieldCheck className="h-4 w-4 text-[#E10600] mr-2 shrink-0" />
              ADMIN ACCOUNT <span className="text-[#E10600] mx-2 font-bold normal-case">/</span>
              <span className="normal-case font-bold text-slate-500">管理者アカウント</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pt-5 px-5 pb-6">
            <div className="flex items-center gap-3.5 border-b border-slate-100 pb-4">
              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-none shrink-0">
                <Mail className="h-4 w-4 text-[#E10600]" />
              </div>
              <div>
                <p className="font-mono text-[9px] font-bold text-slate-400 uppercase tracking-[0.18em]">
                  EMAIL ADDRESS
                </p>
                <p className="font-mono text-xs font-bold text-slate-900 mt-0.5">
                  {user?.email || "\u2014"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3.5 pt-0.5">
              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-none shrink-0">
                <Calendar className="h-4 w-4 text-[#E10600]" />
              </div>
              <div>
                <p className="font-mono text-[9px] font-bold text-slate-400 uppercase tracking-[0.18em]">
                  LAST SIGN IN
                </p>
                <p className="text-xs font-bold font-mono text-slate-900 mt-0.5 uppercase">
                  {user?.last_sign_in_at
                    ? new Date(user.last_sign_in_at).toLocaleString("en-US", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    : "UNAVAILABLE"}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Security */}
        <Card className="relative shadow-2xs border-slate-200/90 rounded-none overflow-hidden bg-white/95">
          <span className="absolute top-0 left-0 h-[3px] w-16 bg-[#FFE600]" />
          <CardHeader className="bg-slate-50/70 border-b border-slate-200/80 pb-3 pt-4 px-5">
            <CardTitle className="text-xs font-black text-slate-950 tracking-wider flex items-center uppercase">
              <span
                className={`${audiowide.className} bg-slate-950 text-[#FFE600] text-[9px] px-1.5 py-0.5 mr-2.5`}
              >
                SEC
              </span>
              <ShieldAlert className="h-4 w-4 text-[#E10600] mr-2 shrink-0" />
              SECURITY INFORMATION <span className="text-[#E10600] mx-2 font-bold normal-case">/</span>
              <span className="normal-case font-bold text-slate-500">セキュリティ情報</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-5 px-5 pb-6">
            <Alert className="border-red-200 border-l-4 border-l-[#E10600] bg-red-50/50 text-slate-900 rounded-none">
              <AlertCircle className="h-4 w-4 text-[#E10600]" />
              <AlertTitle className="font-mono font-black text-[11px] tracking-wider uppercase text-[#E10600] mb-1.5">
                PRIVILEGED ACCESS NOTICE // ROOT CLEARANCE
              </AlertTitle>
              <AlertDescription className="text-slate-700 text-xs leading-relaxed normal-case font-medium">
                Your account has full administrative access to store data, systems, and controls.
                Please ensure multi-factor authentication is active and keep your credentials secure.
              </AlertDescription>
            </Alert>
          </CardContent>
        </Card>
      </div>

      {/* Login History Card */}
      <Card className="relative shadow-2xs border-slate-200/90 rounded-none overflow-hidden bg-white/95">
        <span className="absolute top-0 left-0 h-[3px] w-20 bg-[#E10600]" />
        <CardHeader className="bg-slate-50/70 border-b border-slate-200/80 pb-3 pt-4 px-5">
          <CardTitle className="text-xs font-black text-slate-950 tracking-wider flex items-center uppercase">
            <span
              className={`${audiowide.className} bg-slate-950 text-[#FFE600] text-[9px] px-1.5 py-0.5 mr-2.5`}
            >
              LOG
            </span>
            <History className="h-4 w-4 text-[#E10600] mr-2 shrink-0" />
            LOGIN HISTORY <span className="text-[#E10600] mx-2 font-bold normal-case">/</span>
            <span className="normal-case font-bold text-slate-500">ログイン履歴</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-5 px-5 pb-6">
          <div className="text-sm text-slate-600">
            <p className="font-mono text-[10px] font-bold text-slate-500 uppercase tracking-[0.16em]">
              REGISTERED AUTHENTICATION EVENTS // ADMINISTRATOR SESSION TELEMETRY:
            </p>

            <div className="mt-4 bg-white rounded-none border border-slate-200/90 overflow-hidden">
              <div className="flex justify-between items-center px-5 py-3 bg-slate-50/80 border-b border-slate-200/80">
                <span className="font-mono text-[10px] font-bold text-slate-500 uppercase tracking-[0.18em]">
                  EVENT TYPE
                </span>
                <span className="font-mono text-[10px] font-bold text-slate-500 uppercase tracking-[0.18em]">
                  TIMESTAMP
                </span>
              </div>
              {loginHistory && loginHistory.length > 0 ? (
                loginHistory.map((entry) => (
                  <div
                    key={entry.id}
                    className="group relative flex justify-between items-center px-5 py-3.5 text-xs font-semibold hover:bg-slate-50/90 transition-colors border-b border-slate-100 last:border-b-0"
                  >
                    <span className="absolute left-0 top-0 bottom-0 w-0.5 bg-[#E10600] opacity-0 group-hover:opacity-100 transition-opacity" />
                    <span className="text-slate-950 font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-2.5">
                      <span className="h-1.5 w-1.5 bg-emerald-500 animate-pulse" />
                      SUCCESSFUL LOGIN
                      <span className="hidden sm:inline-block bg-emerald-50 text-emerald-700 border border-emerald-200 px-1.5 py-0.5 text-[9px] font-black">
                        AUTH_OK
                      </span>
                    </span>

                    <span className="font-mono text-[11px] text-slate-500 font-bold uppercase tracking-wider">
                      {new Date(entry.created_at).toLocaleString("en-US", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                        second: "2-digit",
                      })}
                    </span>
                  </div>
                ))
              ) : (
                <div className="p-6 bg-white">
                  <EmptyAccentCard
                    icon={<History className="h-5 w-5" />}
                    title="No Login History"
                    japaneseTitle="履歴なし"
                    japaneseSubtitle="認証ログはまだ記録されていません"
                    description="No authentication events have been recorded for this administrator session yet."
                    kanjiWatermark="履"
                    embedded
                    compact
                  />
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}