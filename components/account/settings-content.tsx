"use client";

import { useState } from "react";
import { m } from "motion/react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ShieldCheck, Lock, User, Shield, History, CreditCard } from "lucide-react";
import { PaymentMethodsList } from "@/components/account/payment-methods-list";
import type { SavedPaymentMethod } from "@/lib/types";

interface SettingsContentProps {
  initialUser: any;
  initialPaymentMethods: SavedPaymentMethod[];
  loginHistory: any[];
  passwordHistory: any[];
}

export function SettingsContent({
  initialUser,
  initialPaymentMethods,
  loginHistory,
  passwordHistory,
}: SettingsContentProps) {
  const [paymentMethods, setPaymentMethods] = useState<SavedPaymentMethod[]>(
    initialPaymentMethods,
  );


  const handlePaymentMethodAdded = async () => {
    const response = await fetch("/api/payment-methods");
    if (response.ok) {
      const methods = await response.json();
      setPaymentMethods(methods);
    }
  };

  return (
    <div className="space-y-6">
      {/* Account Info */}
      <m.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}>
      <Card className="relative border-slate-200/60 shadow-sm rounded-2xl bg-white overflow-hidden">
        <span aria-hidden="true" className="pointer-events-none select-none absolute top-0 left-6 h-[2px] w-12 bg-red-600" />
        <CardHeader className="pb-2">
          <CardTitle className="text-xs font-black text-slate-900 tracking-tight flex items-center uppercase">
            <User className="h-4 w-4 text-slate-400 mr-1.5 shrink-0" />
            ACCOUNT INFORMATION <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">アカウント情報</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 bg-slate-50 border border-slate-100 rounded-xl p-4">
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Email Address</p>
              <p className="text-sm font-semibold text-slate-800">{initialUser?.email}</p>
            </div>
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Last Sign In Activity</p>
              <p className="text-sm font-semibold text-slate-700">
                {initialUser?.last_sign_in_at
                  ? new Date(initialUser.last_sign_in_at).toLocaleString()
                  : "N/A"}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      </m.div>

      {/* Payment Methods */}
      <m.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}>
      <Card className="relative border-slate-200/60 shadow-sm rounded-2xl bg-white overflow-hidden">
        <span aria-hidden="true" className="pointer-events-none select-none absolute top-0 left-6 h-[2px] w-12 bg-red-600" />
        <CardHeader className="pb-2">
          <CardTitle className="text-xs font-black text-slate-900 tracking-tight flex items-center uppercase">
            <CreditCard className="h-4 w-4 text-slate-400 mr-1.5 shrink-0" />
            PAYMENT METHODS <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">決済方法</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-2">
          <PaymentMethodsList
            methods={paymentMethods}
            onMethodAdded={handlePaymentMethodAdded}
          />
        </CardContent>
      </Card>

      </m.div>

      {/* Security & Password History */}
      <m.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}>
      <Card className="relative border-slate-200/60 shadow-sm rounded-2xl bg-white overflow-hidden">
        <span aria-hidden="true" className="pointer-events-none select-none absolute top-0 left-6 h-[2px] w-12 bg-red-600" />
        <CardHeader className="pb-2">
          <CardTitle className="text-xs font-black text-slate-900 tracking-tight flex items-center uppercase">
            <Shield className="h-4 w-4 text-slate-400 mr-1.5 shrink-0" />
            SECURITY SETTINGS <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">セキュリティ</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 pt-3">
          <Alert className="bg-red-50/30 border-red-100 rounded-xl flex items-start p-3.5">
            <ShieldCheck className="h-4 w-4 text-red-600 mt-0.5" />
            <AlertDescription className="text-xs font-medium text-slate-600 ml-2 leading-relaxed">
              Keep your account credentials confidential. Update your password periodically to safeguard your transactions.
            </AlertDescription>
          </Alert>

          <div className="border-t border-dashed border-slate-100 pt-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5 text-slate-400" />
                  Update Security Password
                </h4>
                <p className="text-[11px] font-medium text-slate-400 mt-0.5">
                  Ensure a strong combination of keys to prevent unauthorized profile breaches.
                </p>
              </div>
              <Link href="/auth/change-password" className="w-full sm:w-auto">
                <Button variant="outline" className="w-full sm:w-auto border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 h-9 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors shadow-sm">
                  Change Password
                </Button>
              </Link>
            </div>
          </div>

          <div className="border-t border-dashed border-slate-100 pt-4">
            <div className="text-xs font-medium text-slate-400 leading-relaxed">
              <p className="mb-3">Last password change:</p>
              <div className="space-y-2 mt-1">
                {passwordHistory && passwordHistory.length > 0 ? (
                  <div className="flex justify-between items-center py-2.5 px-3.5 border border-slate-100 bg-slate-50/60 rounded-xl text-slate-700 hover:bg-slate-50/90 transition-colors">
                    <span className="font-bold uppercase tracking-wider text-[10px] text-slate-400 select-none">
                      PASSWORD CHANGED
                    </span>

                    <span className="font-mono font-bold text-slate-800 text-xs">
                      {new Date(passwordHistory[0].created_at).toLocaleString()}
                    </span>
                  </div>
                ) : (
                  <div className="flex justify-center items-center py-5 px-3 border border-dashed border-slate-200 rounded-xl text-slate-400">
                    <span className="text-xs font-medium uppercase tracking-wider">No password change history available</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      </m.div>

      {/* Login History */}
      <m.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}>
      <Card className="relative border-slate-200/60 shadow-sm rounded-2xl bg-white overflow-hidden">
        <span aria-hidden="true" className="pointer-events-none select-none absolute top-0 left-6 h-[2px] w-12 bg-red-600" />
        <CardHeader className="pb-2">
          <CardTitle className="text-xs font-black text-slate-900 tracking-tight flex items-center uppercase">
            <History className="h-4 w-4 text-slate-400 mr-1.5 shrink-0" />
            LOGIN HISTORY <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">ログイン履歴</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-2">
          <div className="text-xs font-medium text-slate-400 leading-relaxed">
            <div className="space-y-2 mt-1">
              {loginHistory && loginHistory.length > 0 ? (
                loginHistory.map((login, index) => (
                  <div
                    key={login.id}
                    className="flex justify-between items-center py-2.5 px-3.5 border border-slate-100 bg-slate-50/60 rounded-xl text-slate-700 hover:bg-slate-50/90 transition-colors"
                  >
                    <span className="font-bold uppercase tracking-wider text-[10px] text-slate-400 select-none">
                      LOGIN ACCESS {index + 1}
                    </span>

                    <span className="font-mono font-bold text-slate-800 text-xs">
                      {new Date(login.created_at).toLocaleString()}
                    </span>
                  </div>
                ))
              ) : (
                <div className="flex justify-center items-center py-5 px-3 border border-dashed border-slate-200 rounded-xl text-slate-400">
                  <span className="text-xs font-medium uppercase tracking-wider">No login history available</span>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
      </m.div>
    </div>
  );
}