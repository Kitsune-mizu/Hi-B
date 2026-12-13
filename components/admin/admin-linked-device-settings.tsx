"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { m } from "motion/react";
import { audiowide } from "@/lib/fonts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Monitor,
  Smartphone,
  Tablet,
  PowerOff,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  LogOut,
} from "lucide-react";
import {
  unlinkAdminDevice,
  signOutLinkedAdminSession,
} from "@/app/actions/admin-settings";
import type { AdminDeviceBindingStatus } from "@/lib/account/admin-device-binding";

interface AdminLinkedDeviceSettingsProps {
  initialBinding: AdminDeviceBindingStatus;
}

function LinkedDeviceIcon({ type }: { type: AdminDeviceBindingStatus["deviceType"] }) {
  if (type === "mobile") return <Smartphone className="h-5 w-5" />;
  if (type === "tablet") return <Tablet className="h-5 w-5" />;
  return <Monitor className="h-5 w-5" />;
}

function formatLinkedAt(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "UNAVAILABLE";
  return date.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function AdminLinkedDeviceSettings({
  initialBinding,
}: AdminLinkedDeviceSettingsProps) {
  const router = useRouter();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isUnlinking, setIsUnlinking] = useState(false);
  const [unlinkComplete, setUnlinkComplete] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [isSignOutDialogOpen, setIsSignOutDialogOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);

  useEffect(() => {
    if (countdown === null) return;
    if (countdown <= 0) {
      router.replace("/panel/login?error=device_unlinked");
      router.refresh();
      return;
    }
    const timer = window.setTimeout(() => {
      setCountdown((value) => (value === null ? null : value - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [countdown, router]);

  const handleUnlink = async () => {
    if (isUnlinking || unlinkComplete) return;
    setIsUnlinking(true);
    setError(null);
    try {
      const result = await unlinkAdminDevice(password);
      if (!result.success) {
        setError(result.error || "The device could not be unlinked.");
        setIsUnlinking(false);
        return;
      }
      setUnlinkComplete(true);
      setPassword("");
      setCountdown(result.logoutAfterSeconds ?? 5);
    } catch {
      setError("An unexpected error occurred. The device is still linked.");
      setIsUnlinking(false);
    }
  };

  const handleSignOut = async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    setSignOutError(null);
    try {
      const result = await signOutLinkedAdminSession();
      if (!result.success) {
        setSignOutError(result.error || "Failed to sign out.");
        setIsSigningOut(false);
        return;
      }
      // Sign out preserves the device binding and HttpOnly browser token.
      router.replace("/panel/login?status=signed_out");
      router.refresh();
    } catch {
      setSignOutError("An unexpected error occurred. Your linked device remains unchanged.");
      setIsSigningOut(false);
    }
  };

  const closeDialog = () => {
    if (isUnlinking || unlinkComplete) return;
    setIsDialogOpen(false);
    setPassword("");
    setError(null);
  };

  return (
    <div className="space-y-5">
      <m.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
      >
        <Card className="relative overflow-hidden rounded-[8px] border-slate-200/90 bg-white/95 shadow-2xs">
          <span className="absolute left-0 top-0 h-[3px] w-24 bg-emerald-600" />
          <CardHeader className="border-b border-slate-200/80 bg-slate-50/70 px-6 py-4">
            <CardTitle className="flex items-center text-xs font-black uppercase tracking-wider text-slate-900">
              <span className={`${audiowide.className} mr-2.5 rounded-[4px] border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[9px] text-emerald-800`}>
                LINK
              </span>
              <ShieldCheck className="mr-2 h-4 w-4 shrink-0 text-emerald-700" />
              LINKED ADMIN DEVICE
              <span className="mx-2 font-bold normal-case text-emerald-700">/</span>
              <span className="normal-case font-bold text-slate-500">端末ロック</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div className="flex min-w-0 items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[7px] border border-emerald-200 bg-emerald-50 text-emerald-800">
                <LinkedDeviceIcon type={initialBinding.deviceType} />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate text-sm font-black text-slate-900">{initialBinding.deviceLabel}</p>
                  <span className="rounded-[4px] border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[9px] font-black uppercase tracking-wider text-emerald-800">
                    DEVICE LOCKED
                  </span>
                </div>
                <p className="mt-1 text-xs font-medium text-slate-600">
                  {initialBinding.browser} · {initialBinding.os}
                </p>
                <p className="mt-1 font-mono text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  Linked {formatLinkedAt(initialBinding.linkedAt)} · Last seen {formatLinkedAt(initialBinding.lastSeenAt)}
                </p>
                <p className="mt-2 max-w-2xl text-xs leading-relaxed text-slate-600">
                  This administrator account can only be used from this browser profile. To move it to another device, unlink this device here first.
                </p>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setSignOutError(null);
                  setIsSignOutDialogOpen(true);
                }}
                className="h-9 rounded-[6px] border-slate-300 bg-white px-4 font-mono text-[10px] font-black uppercase tracking-wider text-slate-700 shadow-none hover:bg-slate-900 hover:text-white"
              >
                <LogOut className="mr-2 h-3.5 w-3.5" />
                SIGN OUT
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setError(null);
                  setIsDialogOpen(true);
                }}
                className="h-9 rounded-[6px] border-red-200 bg-red-50/70 px-4 font-mono text-[10px] font-black uppercase tracking-wider text-[#E10600] shadow-none hover:bg-[#E10600] hover:text-white"
              >
                <PowerOff className="mr-2 h-3.5 w-3.5" />
                UNLINK DEVICE
              </Button>
            </div>
          </CardContent>
        </Card>
      </m.div>

      {isSignOutDialogOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm" role="presentation">
          <div role="dialog" aria-modal="true" aria-labelledby="admin-device-signout-title" className="w-full max-w-md overflow-hidden rounded-[10px] border border-slate-300 bg-white shadow-2xl">
            <div className="h-[3px] w-full bg-slate-700" />
            <div className="border-b border-slate-200 bg-slate-50 px-5 py-4">
              <div className="flex items-center gap-2">
                <LogOut className="h-4 w-4 text-slate-700" />
                <h2 id="admin-device-signout-title" className="font-mono text-xs font-black uppercase tracking-wider text-slate-900">Confirm Sign Out</h2>
              </div>
              <p className="mt-1 font-mono text-[10px] font-semibold uppercase tracking-wide text-slate-500">SESSION ACTION // DEVICE LINK PRESERVED</p>
            </div>
            <div className="space-y-4 p-5">
              <p className="rounded-[7px] border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">
                Sign Out closes this login session only. Your Linked Device registration remains in this browser, so you can sign in again here without unlinking it.
              </p>
              {signOutError && <p role="alert" className="rounded-[6px] border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">{signOutError}</p>}
              <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
                <Button type="button" variant="outline" onClick={() => setIsSignOutDialogOpen(false)} disabled={isSigningOut} className="h-9 rounded-[6px] border-slate-300 px-4 font-mono text-[10px] font-bold uppercase tracking-wider shadow-none">CANCEL</Button>
                <Button type="button" onClick={() => void handleSignOut()} disabled={isSigningOut} className="h-9 rounded-[6px] bg-slate-900 px-4 font-mono text-[10px] font-black uppercase tracking-wider text-white shadow-none hover:bg-slate-700">
                  <LogOut className="mr-2 h-3.5 w-3.5" />
                  {isSigningOut ? "SIGNING OUT..." : "CONFIRM SIGN OUT"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {isDialogOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm" role="presentation">
          <div role="dialog" aria-modal="true" aria-labelledby="admin-device-unlink-title" className="w-full max-w-md overflow-hidden rounded-[10px] border border-slate-300 bg-white shadow-2xl">
            <div className="h-[3px] w-full bg-[#E10600]" />
            <div className="border-b border-slate-200 bg-slate-50 px-5 py-4">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-[#E10600]" />
                <h2 id="admin-device-unlink-title" className="font-mono text-xs font-black uppercase tracking-wider text-slate-900">Confirm Device Unlink</h2>
              </div>
              <p className="mt-1 font-mono text-[10px] font-semibold uppercase tracking-wide text-slate-500">SECURITY ACTION // PASSWORD RE-AUTHENTICATION</p>
            </div>
            <div className="space-y-4 p-5">
              {unlinkComplete ? (
                <div className="space-y-3 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700">
                    <ShieldCheck className="h-6 w-6" />
                  </div>
                  <p className="text-sm font-black text-slate-900">Device successfully unlinked</p>
                  <p className="text-xs leading-relaxed text-slate-600">This session is being closed. The next successful admin login can claim a new device.</p>
                  <p className="font-mono text-2xl font-black tabular-nums text-[#E10600]">00:0{Math.max(0, countdown ?? 0)}</p>
                  <p className="font-mono text-[9px] font-bold uppercase tracking-widest text-slate-400">Secure logout in progress</p>
                </div>
              ) : (
                <>
                  <div className="rounded-[7px] border border-amber-200 bg-amber-50/70 p-3 text-xs leading-relaxed text-amber-900">
                    Unlinking immediately removes this device lock and signs out this browser. You will need to sign in again on the device you want to link next.
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="unlink-admin-password" className="font-mono text-[10px] font-black uppercase tracking-wider text-slate-600">Current account password</label>
                    <input id="unlink-admin-password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} disabled={isUnlinking} className="h-10 w-full rounded-[6px] border border-slate-300 bg-slate-50 px-3 text-sm text-slate-900 outline-none transition focus:border-[#E10600] focus:ring-2 focus:ring-red-100 disabled:opacity-60" placeholder="Enter your password" />
                  </div>
                  {error && <p role="alert" className="rounded-[6px] border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">{error}</p>}
                  <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
                    <Button type="button" variant="outline" onClick={closeDialog} disabled={isUnlinking} className="h-9 rounded-[6px] border-slate-300 px-4 font-mono text-[10px] font-bold uppercase tracking-wider shadow-none">CANCEL</Button>
                    <Button type="button" onClick={() => void handleUnlink()} disabled={isUnlinking || !password} className="h-9 rounded-[6px] bg-[#E10600] px-4 font-mono text-[10px] font-black uppercase tracking-wider text-white shadow-none hover:bg-red-700 disabled:opacity-60">
                      {isUnlinking ? <><RefreshCw className="mr-2 h-3.5 w-3.5 animate-spin" /> UNLINKING...</> : "CONFIRM & LOG OUT"}
                    </Button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
