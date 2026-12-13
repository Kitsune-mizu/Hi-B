"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, m } from "motion/react";
import { audiowide } from "@/lib/fonts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Monitor,
  Smartphone,
  Tablet,
  PowerOff,
  Loader2,
  Lock,
  ShieldAlert,
  ShieldCheck,
  LogOut,
  AlertCircle,
  X,
} from "lucide-react";
import {
  registerAdminDevicePasskey,
  unlinkAdminDevice,
  signOutLinkedAdminSession,
} from "@/app/actions/admin-settings";
import { createClient } from "@/lib/supabase/client";
import { registerDeviceBoundAdminPasskey } from "@/lib/account/admin-device-webauthn";
import type { AdminDeviceBindingStatus } from "@/lib/account/admin-device-binding";

const CYBER_EASE = [0.22, 1, 0.36, 1] as const;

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
  const [passkeyRegistered, setPasskeyRegistered] = useState(initialBinding.passkeyRegistered);
  const [isRegisteringPasskey, setIsRegisteringPasskey] = useState(false);
  const [passkeyError, setPasskeyError] = useState<string | null>(null);
  const [passkeyNotice, setPasskeyNotice] = useState<string | null>(null);
  const [isSignOutDialogOpen, setIsSignOutDialogOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);

  const closeSignOutDialog = () => {
    if (isSigningOut) return;
    setIsSignOutDialogOpen(false);
    setSignOutError(null);
  };

  const closeDialog = () => {
    if (isUnlinking) return;
    setIsDialogOpen(false);
    setPassword("");
    setError(null);
  };

  useEffect(() => {
    if (!isSignOutDialogOpen && !isDialogOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (isSignOutDialogOpen && !isSigningOut) {
        setIsSignOutDialogOpen(false);
        setSignOutError(null);
      }
      if (isDialogOpen && !isUnlinking) {
        setIsDialogOpen(false);
        setPassword("");
        setError(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isSignOutDialogOpen, isSigningOut, isDialogOpen, isUnlinking]);

  const handleUnlink = async () => {
    if (isUnlinking) return;
    setIsUnlinking(true);
    setError(null);
    try {
      const result = await unlinkAdminDevice(password);
      if (!result.success) {
        setError(result.error || "The device could not be unlinked.");
        setIsUnlinking(false);
        return;
      }
      setPassword("");
      router.replace("/panel/login?error=device_unlinked");
      router.refresh();
    } catch {
      setError("An unexpected error occurred. The device is still linked.");
      setIsUnlinking(false);
    }
  };

  const handleRegisterPasskey = async () => {
    if (isRegisteringPasskey || passkeyRegistered) return;
    setIsRegisteringPasskey(true);
    setPasskeyError(null);
    setPasskeyNotice(null);

    const supabase = createClient();
    let registeredPasskeyId: string | null = null;
    try {
      const registered = await registerDeviceBoundAdminPasskey(supabase);
      registeredPasskeyId = registered.passkeyRecordId;
      const saved = await registerAdminDevicePasskey(
        registered.credentialId,
        registered.passkeyRecordId,
      );

      if (!saved.success) {
        await supabase.auth.passkey.delete({
          passkeyId: registered.passkeyRecordId,
        }).catch(() => null);
        setPasskeyError(saved.error || "The platform security key could not be saved.");
        setIsRegisteringPasskey(false);
        return;
      }

      setPasskeyRegistered(true);
      setPasskeyNotice("Device Passkey registered. This device can now be verified from another browser.");
      router.refresh();
    } catch (registrationError) {
      if (registeredPasskeyId) {
        await supabase.auth.passkey.delete({
          passkeyId: registeredPasskeyId,
        }).catch(() => null);
      }
      setPasskeyError(
        registrationError instanceof Error
          ? registrationError.message
          : "The platform security key could not be registered.",
      );
    } finally {
      setIsRegisteringPasskey(false);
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

  const isBusy = isSigningOut || isUnlinking;

  const targetDeviceSummary = (
    <div className="flex items-center gap-3 rounded-[8px] border border-slate-200/90 bg-slate-50/80 px-3.5 py-2.5">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] border border-emerald-200 bg-emerald-50 text-emerald-800">
        <LinkedDeviceIcon type={initialBinding.deviceType} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-black text-slate-900">
          {initialBinding.deviceLabel}
        </p>
        <p className="truncate font-mono text-[10px] font-semibold uppercase tracking-wide text-slate-500">
          {initialBinding.browser} · {initialBinding.os}
        </p>
      </div>
      <span className="shrink-0 rounded-[4px] border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[9px] font-black uppercase tracking-wider text-emerald-800">
        LINKED
      </span>
    </div>
  );

  return (
    <div className="space-y-5">
      <m.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: CYBER_EASE }}
      >
        <Card className="relative overflow-hidden rounded-[8px] border-slate-200/90 bg-white/95 shadow-2xs transition-colors hover:border-slate-300/90">
          <span className="absolute left-0 top-0 h-[3px] w-24 bg-emerald-600" />
          {isBusy && (
            <m.span
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.8, ease: CYBER_EASE }}
              style={{ originX: 0 }}
              className="absolute inset-x-0 top-0 z-10 h-[3px] bg-[#E10600]"
            />
          )}
          <CardHeader className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-slate-50/70 px-6 py-4">
            <CardTitle className="flex items-center text-xs font-black uppercase tracking-wider text-slate-900">
              <span className={`${audiowide.className} mr-2.5 rounded-[4px] border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[9px] text-emerald-800`}>
                LINK
              </span>
              <ShieldCheck className="mr-2 h-4 w-4 shrink-0 text-emerald-700" />
              LINKED ADMIN DEVICE
              <span className="mx-2 font-bold normal-case text-emerald-700">/</span>
              <span className="normal-case font-bold text-slate-500">端末ロック</span>
            </CardTitle>

            <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-emerald-200 bg-emerald-50/90 px-2.5 py-0.5 font-mono text-[9px] font-black uppercase tracking-wider text-emerald-800">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-600" />
              </span>
              {passkeyRegistered ? "DEVICE-BOUND" : "COOKIE FAST-PATH"}
            </span>
          </CardHeader>
          <CardContent className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div className="flex min-w-0 items-start gap-3.5">
              <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-[8px] border border-emerald-200 bg-emerald-50/90 text-emerald-800 shadow-2xs">
                <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-emerald-500" />
                <LinkedDeviceIcon type={initialBinding.deviceType} />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate text-sm font-black text-slate-900">{initialBinding.deviceLabel}</p>
                  <span className="inline-flex items-center gap-1 rounded-[4px] border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[9px] font-black uppercase tracking-wider text-emerald-800">
                    <Lock className="h-2.5 w-2.5" />
                    {passkeyRegistered ? "PLATFORM DEVICE" : "COOKIE LINKED"}
                  </span>
                </div>
                <p className="mt-1 text-xs font-semibold text-slate-600">
                  {initialBinding.browser} · {initialBinding.os}
                </p>
                <p className="mt-1 font-mono text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  Linked {formatLinkedAt(initialBinding.linkedAt)} · Last seen {formatLinkedAt(initialBinding.lastSeenAt)}
                </p>
                <p className="mt-2 max-w-2xl text-xs leading-relaxed text-slate-600">
                  This device is trusted independently of the browser. The secure cookie keeps sign-in fast; when it is missing, another browser can verify this device with its platform security key.
                </p>

                {!passkeyRegistered && (
                  <div className="mt-3 flex max-w-2xl items-start gap-2.5 rounded-[8px] border border-amber-200/90 border-l-4 border-l-amber-500 bg-amber-50/75 px-3.5 py-2.5 text-slate-900 shadow-2xs">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    <div className="min-w-0">
                      <p className="font-mono text-[10px] font-black uppercase tracking-wider text-amber-900">
                        PASSKEY NOT ACTIVATED // ACCESS LOCKOUT RISK
                      </p>
                      <p className="mt-0.5 text-xs font-medium leading-relaxed text-amber-950/90">
                        Without an active device passkey, sign-in relies solely on this browser&apos;s secure cookie. If the cookie is cleared or lost before you unlink this device, you will lose access to this terminal.
                      </p>
                    </div>
                  </div>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {passkeyRegistered ? (
                    <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-mono text-[9px] font-black uppercase tracking-wider text-emerald-800">
                      <ShieldCheck className="h-3 w-3" />
                      PLATFORM PASSKEY REGISTERED
                    </span>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      disabled={isBusy || isRegisteringPasskey}
                      onClick={handleRegisterPasskey}
                      className="inline-flex h-8 items-center justify-center gap-1.5 rounded-full bg-emerald-700 px-3 font-mono text-[9px] font-black uppercase tracking-wider text-white hover:bg-emerald-800"
                    >
                      {isRegisteringPasskey ? (
                        <>
                          <span className="inline-flex size-3 shrink-0 items-center justify-center">
                            <Loader2
                              style={{ transformBox: "fill-box", transformOrigin: "center" }}
                              className="size-3 shrink-0 animate-spin"
                            />
                          </span>
                          <span className="leading-none">REGISTERING DEVICE KEY</span>
                        </>
                      ) : (
                        <>
                          <Lock className="h-3 w-3 shrink-0" />
                          <span className="leading-none">REGISTER DEVICE PASSKEY</span>
                        </>
                      )}
                    </Button>
                  )}
                </div>

                {passkeyError && (
                  <div
                    role="alert"
                    className="mt-3 flex max-w-2xl items-start justify-between gap-3 rounded-[8px] border border-red-200/90 border-l-4 border-l-[#E10600] bg-red-50/75 px-3.5 py-2.5 text-slate-900 shadow-2xs"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#E10600]" />
                      <div className="min-w-0">
                        <p className="font-mono text-[10px] font-black uppercase tracking-wider text-[#E10600]">
                          PASSKEY REGISTRATION FAILED // VERIFICATION BLOCKED
                        </p>
                        <p className="mt-0.5 text-xs font-medium leading-relaxed text-slate-700">
                          {passkeyError}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPasskeyError(null)}
                      aria-label="Dismiss passkey error"
                      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[5px] text-slate-400 transition-colors hover:bg-red-100/80 hover:text-slate-700"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                {passkeyNotice && (
                  <div
                    role="status"
                    className="mt-3 flex max-w-2xl items-start justify-between gap-3 rounded-[8px] border border-emerald-200/90 border-l-4 border-l-emerald-600 bg-emerald-50/75 px-3.5 py-2.5 text-slate-900 shadow-2xs"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                      <div className="min-w-0">
                        <p className="font-mono text-[10px] font-black uppercase tracking-wider text-emerald-800">
                          PASSKEY REGISTERED // HARDWARE BOUND
                        </p>
                        <p className="mt-0.5 text-xs font-medium leading-relaxed text-slate-700">
                          {passkeyNotice}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPasskeyNotice(null)}
                      aria-label="Dismiss passkey notice"
                      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[5px] text-slate-400 transition-colors hover:bg-emerald-100/80 hover:text-slate-700"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2.5">
              <Button
                type="button"
                variant="outline"
                disabled={isBusy}
                onClick={() => {
                  setSignOutError(null);
                  setIsSignOutDialogOpen(true);
                }}
                className="group relative inline-flex h-9 items-center justify-center gap-1.5 overflow-hidden rounded-full border-slate-300 bg-white px-4 font-mono text-[10px] font-black uppercase tracking-wider text-slate-700 shadow-none transition-all duration-200 hover:border-slate-400 hover:bg-slate-100 hover:text-slate-950"
              >
                <LogOut className="h-3.5 w-3.5 shrink-0 transition-transform duration-200 group-hover:-translate-x-0.5" />
                <span className="leading-none">SIGN OUT</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={isBusy}
                onClick={() => {
                  setError(null);
                  setIsDialogOpen(true);
                }}
                className="group inline-flex h-9 items-center justify-center gap-1.5 rounded-full border-red-200 bg-red-50/70 px-4 font-mono text-[10px] font-black uppercase tracking-wider text-[#E10600] shadow-none transition-all duration-200 hover:border-[#E10600] hover:bg-red-100 hover:text-[#E10600]"
              >
                <PowerOff className="h-3.5 w-3.5 shrink-0 transition-transform duration-200 group-hover:scale-110" />
                <span className="leading-none">UNLINK DEVICE</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      </m.div>

      <AnimatePresence>
        {isSignOutDialogOpen && (
          <m.div
            key="signout-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={(event) => {
              if (event.target === event.currentTarget) closeSignOutDialog();
            }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm"
            role="presentation"
          >
            <m.div
              key="signout-modal"
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.24, ease: CYBER_EASE }}
              role="dialog"
              aria-modal="true"
              aria-labelledby="admin-device-signout-title"
              className="relative w-full max-w-md overflow-hidden rounded-[8px] border border-slate-300 bg-white shadow-2xl"
            >
              <div className="relative h-[3px] w-full bg-slate-200/80">
                <span className="absolute left-0 top-0 h-[3px] w-24 bg-slate-900" />
                <span className="absolute left-24 top-0 h-[3px] w-8 bg-emerald-500" />
              </div>

              <div className="flex items-start justify-between gap-3 border-b border-slate-200/80 bg-slate-50/80 px-5 py-4">
                <div>
                  <h2
                    id="admin-device-signout-title"
                    className="flex items-center text-xs font-black uppercase tracking-wider text-slate-900"
                  >
                    <span
                      className={`${audiowide.className} mr-2 rounded-[4px] border border-slate-300 bg-white px-2 py-0.5 text-[9px] text-slate-800`}
                    >
                      SES
                    </span>
                    <LogOut className="mr-2 h-4 w-4 shrink-0 text-slate-800" />
                    Confirm Sign Out
                    <span className="mx-1.5 font-bold normal-case text-slate-400">/</span>
                    <span className="normal-case font-bold text-slate-500">サインアウト</span>
                  </h2>
                  <p className="mt-1 font-mono text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                    SESSION ACTION // DEVICE LINK PRESERVED
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeSignOutDialog}
                  disabled={isSigningOut}
                  aria-label="Close sign out dialog"
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border border-transparent text-slate-400 transition-colors hover:border-slate-200 hover:bg-white hover:text-slate-700 disabled:pointer-events-none disabled:opacity-50"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-4 p-5">
                {targetDeviceSummary}

                <div className="flex items-start gap-2.5 rounded-[8px] border border-emerald-200/90 bg-emerald-50/60 p-3 text-xs leading-relaxed text-slate-700">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                  <p>
                    Sign Out closes this login session only. Your device registration remains active; this browser can use its secure cookie, while another browser can verify the same device.
                  </p>
                </div>

                {signOutError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-[8px] border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-medium text-red-700"
                  >
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E10600]" />
                    <span>{signOutError}</span>
                  </div>
                )}
              </div>

              <div className="flex flex-col-reverse gap-2 border-t border-slate-200/80 bg-slate-50/70 px-5 py-3.5 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={closeSignOutDialog}
                  disabled={isSigningOut}
                  className="h-9 rounded-full border-slate-300 bg-white px-4 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-700 shadow-none transition-all duration-200 hover:border-slate-400 hover:bg-slate-100 hover:text-slate-950"
                >
                  CANCEL
                </Button>
                <Button
                  type="button"
                  onClick={() => void handleSignOut()}
                  disabled={isSigningOut}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-slate-950 px-4 font-mono text-[10px] font-black uppercase tracking-wider text-white shadow-none transition-all duration-200 hover:bg-slate-800 disabled:opacity-60"
                >
                  {isSigningOut ? (
                    <>
                      <span className="inline-flex size-3.5 shrink-0 items-center justify-center">
                        <Loader2
                          style={{ transformBox: "fill-box", transformOrigin: "center" }}
                          className="size-3.5 shrink-0 animate-spin"
                        />
                      </span>
                      <span className="leading-none">SIGNING OUT...</span>
                    </>
                  ) : (
                    <>
                      <LogOut className="h-3.5 w-3.5 shrink-0" />
                      <span className="leading-none">CONFIRM SIGN OUT</span>
                    </>
                  )}
                </Button>
              </div>
            </m.div>
          </m.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isDialogOpen && (
          <m.div
            key="unlink-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={(event) => {
              if (event.target === event.currentTarget) closeDialog();
            }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm"
            role="presentation"
          >
            <m.div
              key="unlink-modal"
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.24, ease: CYBER_EASE }}
              role="dialog"
              aria-modal="true"
              aria-labelledby="admin-device-unlink-title"
              className="relative w-full max-w-md overflow-hidden rounded-[8px] border border-slate-300 bg-white shadow-2xl"
            >
              <div className="relative h-[3px] w-full bg-slate-200/80">
                <span className="absolute left-0 top-0 h-[3px] w-24 bg-[#E10600]" />
                <span className="absolute left-24 top-0 h-[3px] w-8 bg-[#FFE600]" />
              </div>

              <div className="flex items-start justify-between gap-3 border-b border-slate-200/80 bg-slate-50/80 px-5 py-4">
                <div>
                  <h2
                    id="admin-device-unlink-title"
                    className="flex items-center text-xs font-black uppercase tracking-wider text-slate-900"
                  >
                    <span
                      className={`${audiowide.className} mr-2 rounded-[4px] border border-red-200 bg-red-50 px-2 py-0.5 text-[9px] text-[#E10600]`}
                    >
                      SEC
                    </span>
                    <ShieldAlert className="mr-2 h-4 w-4 shrink-0 text-[#E10600]" />
                    Confirm Device Unlink
                    <span className="mx-1.5 font-bold normal-case text-[#E10600]">/</span>
                    <span className="normal-case font-bold text-slate-500">端末解除</span>
                  </h2>
                  <p className="mt-1 font-mono text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                    SECURITY ACTION // PASSWORD RE-AUTHENTICATION
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeDialog}
                  disabled={isUnlinking}
                  aria-label="Close device unlink dialog"
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border border-transparent text-slate-400 transition-colors hover:border-slate-200 hover:bg-white hover:text-slate-700 disabled:pointer-events-none disabled:opacity-50"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-4 p-5">
                {targetDeviceSummary}

                <div className="flex items-start gap-2.5 rounded-[8px] border border-amber-200/90 bg-amber-50/70 p-3 text-xs leading-relaxed text-amber-950">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <p>
                    Unlinking immediately removes this device lock and signs out this browser. You will need to sign in again on the device you want to link next.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="unlink-admin-password"
                    className="block font-mono text-[10px] font-black uppercase tracking-wider text-slate-600"
                  >
                    Current account password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      id="unlink-admin-password"
                      type="password"
                      autoComplete="current-password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" && password && !isUnlinking) {
                          event.preventDefault();
                          void handleUnlink();
                        }
                      }}
                      disabled={isUnlinking}
                      className="h-10 w-full rounded-[8px] border border-slate-300 bg-slate-50/80 pl-9 pr-3 text-sm text-slate-900 outline-none transition focus:border-[#E10600] focus:bg-white focus:ring-2 focus:ring-red-100 disabled:opacity-60"
                      placeholder="Enter your password"
                    />
                  </div>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-[8px] border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-medium text-red-700"
                  >
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E10600]" />
                    <span>{error}</span>
                  </div>
                )}
              </div>

              <div className="flex flex-col-reverse gap-2 border-t border-slate-200/80 bg-slate-50/70 px-5 py-3.5 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={closeDialog}
                  disabled={isUnlinking}
                  className="h-9 rounded-full border-slate-300 bg-white px-4 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-700 shadow-none transition-all duration-200 hover:border-slate-400 hover:bg-slate-100 hover:text-slate-950"
                >
                  CANCEL
                </Button>
                <Button
                  type="button"
                  onClick={() => void handleUnlink()}
                  disabled={isUnlinking || !password}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-[#E10600] px-4 font-mono text-[10px] font-black uppercase tracking-wider text-white shadow-none transition-all duration-200 hover:bg-red-700 disabled:opacity-60"
                >
                  {isUnlinking ? (
                    <>
                      <span className="inline-flex size-3.5 shrink-0 items-center justify-center">
                        <Loader2
                          style={{ transformBox: "fill-box", transformOrigin: "center" }}
                          className="size-3.5 shrink-0 animate-spin"
                        />
                      </span>
                      <span className="leading-none">UNLINKING...</span>
                    </>
                  ) : (
                    <>
                      <PowerOff className="h-3.5 w-3.5 shrink-0" />
                      <span className="leading-none">CONFIRM &amp; LOG OUT</span>
                    </>
                  )}
                </Button>
              </div>
            </m.div>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}