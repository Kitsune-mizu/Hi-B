import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin"; // UPDATE 1: Import admin client untuk bypass RLS
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertCircle, ShieldAlert, ShieldCheck, History, Mail, Calendar } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export default async function AdminSettingsPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // UPDATE 2: Fetch data riwayat login dari table login_history menggunakan Admin Client
  const adminSupabase = createAdminClient();

  const { data: loginHistory, error: loginHistoryError } = await adminSupabase
    .from("login_history")
    .select(`
      id,
      ip_address,
      user_agent,
      login_time,
      status,
      created_at
    `)
    .eq("user_id", user?.id)
    .order("created_at", { ascending: false })
    .limit(5);

  console.log("[ADMIN_LOGIN_HISTORY]", {
    loginHistory,
    loginHistoryError,
    userId: user?.id,
  });

  return (
    <div className="space-y-6 p-4 sm:p-6 max-w-7xl mx-auto select-none">
      {/* Header */}
      <div>
        {/* PEMBARUAN: Judul utama menggunakan format | TEXT UPPERCASE / text jepang */}
        <h1 className="font-heading text-3xl font-bold flex items-center uppercase tracking-tight text-slate-900 leading-none">
          <span className="text-red-600 mr-2 select-none normal-case">|</span>
          SETTINGS <span className="text-red-600 mx-2 font-bold normal-case">/</span> <span className="normal-case text-2xl font-bold text-slate-700">システム設定</span>
        </h1>
        <p className="text-xs font-medium text-slate-400 uppercase tracking-wider pl-4 mt-2">
          Manage admin settings, configurations, and session security
        </p>
      </div>

      {/* Grid Layout untuk Informasi Akun & Keamanan */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* Admin Info */}
        {/* PEMBARUAN: Ditambahkan border halus & kontainer rounded-2xl */}
        <Card className="shadow-sm border-slate-200/60 rounded-2xl overflow-hidden bg-white">
          <CardHeader className="bg-slate-50/50 border-b border-slate-100 pb-3">
            {/* PEMBARUAN: CardTitle disesuaikan format TEXT UPPERCASE / text jepang */}
            <CardTitle className="text-xs font-black text-slate-900 tracking-tight flex items-center uppercase">
              <ShieldCheck className="h-4 w-4 text-slate-400 mr-1.5 shrink-0" /> ADMIN ACCOUNT <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">管理者アカウント</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pt-5">
            <div className="flex items-center gap-3 border-b border-slate-50 pb-3">
              <div className="p-2 bg-slate-50 border border-slate-100 rounded-xl shrink-0">
                <Mail className="h-4 w-4 text-slate-400" />
              </div>
              <div>
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Email Address</p>
                <p className="text-xs font-semibold text-slate-800">{user?.email || "—"}</p>
              </div>
            </div>

            <div className="flex items-center gap-3 pt-1">
              <div className="p-2 bg-slate-50 border border-slate-100 rounded-xl shrink-0">
                <Calendar className="h-4 w-4 text-slate-400" />
              </div>
              <div>
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Last Sign In</p>
                <p className="text-xs font-bold font-mono text-slate-800">
                  {user?.last_sign_in_at
                    ? new Date(user.last_sign_in_at).toLocaleString("en-US", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    : "N/A"}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Security */}
        {/* PEMBARUAN: Ditambahkan border halus & kontainer rounded-2xl */}
        <Card className="shadow-sm border-slate-200/60 rounded-2xl overflow-hidden bg-white">
          <CardHeader className="bg-slate-50/50 border-b border-slate-100 pb-3">
            {/* PEMBARUAN: CardTitle disesuaikan format TEXT UPPERCASE / text jepang */}
            <CardTitle className="text-xs font-black text-slate-900 tracking-tight flex items-center uppercase">
              <ShieldAlert className="h-4 w-4 text-slate-400 mr-1.5 shrink-0" /> SECURITY INFORMATION <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">セキュリティ情報</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-5">
            <Alert className="border-rose-200 bg-rose-50/40 text-rose-800 rounded-xl">
              <AlertCircle className="h-4 w-4 text-rose-600" />
              <AlertTitle className="font-bold text-xs tracking-wide uppercase text-rose-900 mb-1">Privileged Access Notice</AlertTitle>
              <AlertDescription className="text-rose-700/90 text-xs leading-relaxed normal-case font-medium">
                Your account has full administrative access to store data, systems, and controls. 
                Please ensure multi-factor authentication is active and keep your credentials secure.
              </AlertDescription>
            </Alert>
          </CardContent>
        </Card>
      </div>

      {/* Login History Card */}
      {/* PEMBARUAN: Ditambahkan border halus & kontainer rounded-2xl */}
      <Card className="shadow-sm border-slate-200/60 rounded-2xl overflow-hidden bg-white">
        <CardHeader className="bg-slate-50/50 border-b border-slate-100 pb-3">
          {/* PEMBARUAN: CardTitle disesuaikan format TEXT UPPERCASE / text jepang */}
          <CardTitle className="text-xs font-black text-slate-900 tracking-tight flex items-center uppercase">
            <History className="h-4 w-4 text-slate-400 mr-1.5 shrink-0" /> LOGIN HISTORY <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">ログイン履歴</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-5">
          <div className="text-sm text-slate-600">
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wide">All registered authentication events for this administrator session:</p>
            
            <div className="mt-4 bg-white rounded-xl border border-slate-200/70 overflow-hidden">
              <div className="flex justify-between items-center px-4 py-2.5 bg-slate-50/60 border-b border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Event Type</span>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Timestamp</span>
              </div>
              {loginHistory && loginHistory.length > 0 ? (
                loginHistory.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex justify-between items-center px-4 py-3 text-xs font-semibold hover:bg-slate-50/40 transition-colors border-b border-slate-50 last:border-b-0"
                  >
                    <span className="text-slate-800 flex items-center gap-2">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      Successful Login
                    </span>

                    <span className="font-mono text-[11px] text-slate-400 font-bold uppercase tracking-wide">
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
                <div className="px-4 py-8 text-center text-xs font-bold uppercase tracking-wider text-slate-400 bg-white">
                  No login history found
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}