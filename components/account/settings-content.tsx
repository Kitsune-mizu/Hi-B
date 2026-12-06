"use client";

import { useState, useTransition } from "react";
import { m } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  ShieldCheck,
  Lock,
  User,
  Shield,
  Bell,
  Monitor,
  Smartphone,
  Tablet,
  LogOut,
  Trash2,
  AlertTriangle,
  Package,
  Sparkles,
  Heart,
} from "lucide-react";
import {
  updateCustomerNotificationPreference,
  signOutCurrentCustomerSession,
  signOutOtherCustomerSessions,
  type CustomerNotificationPreferences,
  type NotificationPreferenceKey,
} from "@/app/actions/account-settings";
import type {
  CustomerActiveSession,
  SessionDeviceType,
} from "@/lib/account/session-device";

interface HistoryEntry {
  id: string;
  created_at: string;
}

interface SettingsContentProps {
  initialUser: {
    id?: string;
    last_sign_in_at?: string | null;
  };
  currentSession: CustomerActiveSession;
  initialOtherSessions: CustomerActiveSession[];
  lastSignInDevice: string;
  passwordHistory: HistoryEntry[];
  initialPreferences: CustomerNotificationPreferences;
}

interface PreferenceItemConfig {
  key: NotificationPreferenceKey;
  title: string;
  description: string;
  icon: typeof Package;
}

const CUSTOMER_PREFERENCE_ITEMS: PreferenceItemConfig[] = [
  {
    key: "orderUpdates",
    title: "Order & Delivery Status Alerts",
    description: "Receive real-time in-app alerts when orders are confirmed, packed, shipped, or delivered.",
    icon: Package,
  },
  {
    key: "restockAlerts",
    title: "Wishlist & Low-Stock Alerts",
    description: "Get notified when items in your wishlist are running low or restocked.",
    icon: Heart,
  },
  {
    key: "productDrops",
    title: "New Drops & Catalog Updates",
    description: "Stay informed about limited releases and newly added Hikaru Bouken collections.",
    icon: Sparkles,
  },
];

const CARD_EASE = [0.22, 1, 0.36, 1] as const;

function DeviceTypeIcon({
  deviceType,
  className,
}: {
  deviceType: SessionDeviceType;
  className?: string;
}) {
  if (deviceType === "mobile") {
    return <Smartphone className={className} />;
  }
  if (deviceType === "tablet") {
    return <Tablet className={className} />;
  }
  return <Monitor className={className} />;
}

export function SettingsContent({
  initialUser,
  currentSession,
  initialOtherSessions,
  lastSignInDevice,
  passwordHistory,
  initialPreferences,
}: SettingsContentProps) {
  const router = useRouter();
  const [preferences, setPreferences] =
    useState<CustomerNotificationPreferences>(initialPreferences);
  const [otherSessions, setOtherSessions] =
    useState<CustomerActiveSession[]>(initialOtherSessions);
  const [savingKey, setSavingKey] = useState<NotificationPreferenceKey | null>(null);
  const [isRevokingOthers, startRevokeTransition] = useTransition();
  const [isSigningOut, setIsSigningOut] = useState(false);

  const totalActiveSessions = 1 + otherSessions.length;

  const handleTogglePreference = async (key: NotificationPreferenceKey) => {
    if (savingKey) return;
    const previousValue = preferences[key];
    const nextValue = !previousValue;

    setPreferences((prev) => ({ ...prev, [key]: nextValue }));
    setSavingKey(key);

    try {
      const result = await updateCustomerNotificationPreference(key, nextValue);
      if (!result.success) {
        setPreferences((prev) => ({ ...prev, [key]: previousValue }));
        toast.error(result.error || "Failed to update notification preference.");
        return;
      }
      toast.success(nextValue ? "Notification enabled." : "Notification muted.");
    } catch {
      setPreferences((prev) => ({ ...prev, [key]: previousValue }));
      toast.error("An unexpected error occurred while saving.");
    } finally {
      setSavingKey(null);
    }
  };

  const handleSignOutOthers = () => {
    startRevokeTransition(async () => {
      const result = await signOutOtherCustomerSessions();
      if (!result.success) {
        toast.error(result.error || "Unable to sign out other devices.");
        return;
      }
      setOtherSessions([]);
      toast.success("All other active sessions have been signed out.");
      router.refresh();
    });
  };

  const handleSignOutCurrent = async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    try {
      const result = await signOutCurrentCustomerSession();
      if (!result.success) {
        setIsSigningOut(false);
        toast.error(result.error || "Failed to sign out. Please try again.");
        return;
      }
      router.replace("/auth/login");
      router.refresh();
    } catch {
      setIsSigningOut(false);
      toast.error("Failed to sign out. Please try again.");
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Account & Session Management */}
      <m.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: CARD_EASE }}
      >
        <Card className="relative overflow-hidden rounded-2xl border-slate-200/60 bg-white shadow-sm">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-6 top-0 h-[2px] w-12 select-none bg-red-600"
          />
          <CardHeader className="pb-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex flex-wrap items-center text-xs font-black uppercase tracking-tight text-slate-900">
                <User className="mr-1.5 h-4 w-4 shrink-0 text-slate-400" />
                ACCOUNT &amp; SESSION{" "}
                <span className="mx-1.5 font-bold normal-case text-red-600">/</span>{" "}
                <span className="font-bold normal-case text-slate-500">
                  アカウント・セッション
                </span>
              </CardTitle>

              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${
                  totalActiveSessions > 1
                    ? "bg-amber-100 text-amber-900"
                    : "bg-slate-100 text-slate-700"
                }`}
              >
                {totalActiveSessions} ACTIVE{" "}
                {totalActiveSessions > 1 ? "DEVICES" : "DEVICE"}
              </span>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 pt-4">
            {/* Active Device & Session Controls */}
            <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-100 bg-slate-50 p-4 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-700">
                  <DeviceTypeIcon
                    deviceType={currentSession.deviceType}
                    className="h-4 w-4"
                  />
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Device
                    </p>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                      CURRENT SESSION ACTIVE
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-slate-800">
                    {currentSession.deviceLabel}
                  </p>
                  <p className="font-mono text-[11px] text-slate-500">
                    {currentSession.os}
                    {currentSession.ipAddress ? ` · ${currentSession.ipAddress}` : ""}
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isRevokingOthers}
                  onClick={handleSignOutOthers}
                  className="h-9 w-full rounded-full border-slate-200 bg-white px-4 text-xs font-bold uppercase tracking-wider text-slate-800 hover:border-slate-300 hover:bg-slate-100 hover:text-slate-950 sm:w-auto"
                >
                  {isRevokingOthers ? "Revoking..." : "Sign Out Other Devices"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSigningOut}
                  onClick={() => void handleSignOutCurrent()}
                  className="h-9 w-full rounded-full border-slate-200 bg-white px-4 text-xs font-bold uppercase tracking-wider text-slate-700 hover:border-red-200 hover:bg-red-50 hover:text-red-700 sm:w-auto"
                >
                  <LogOut className="mr-1.5 h-3.5 w-3.5" />
                  {isSigningOut ? "Signing Out..." : "Sign Out"}
                </Button>
              </div>
            </div>

            {/* Other Active Sessions (Mobile, Tablet, Other Browsers) */}
            <div className="border-t border-dashed border-slate-100 pt-4">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Other Active Sessions
                </span>
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {otherSessions.length}{" "}
                  {otherSessions.length === 1 ? "DEVICE" : "DEVICES"}
                </span>
              </div>

              {otherSessions.length > 0 ? (
                <div className="space-y-2">
                  {otherSessions.map((session) => (
                    <div
                      key={session.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200/70 bg-amber-50/40 px-3.5 py-2.5 text-slate-700"
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-amber-200/80 bg-white text-slate-700">
                          <DeviceTypeIcon
                            deviceType={session.deviceType}
                            className="h-4 w-4"
                          />
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-slate-800">
                              {session.deviceLabel}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-amber-900">
                              <span className="h-1.5 w-1.5 rounded-full bg-amber-600" />
                              ACTIVE
                            </span>
                          </div>
                          <p className="font-mono text-[11px] text-slate-500">
                            {session.os}
                            {session.ipAddress ? ` · ${session.ipAddress}` : ""}
                          </p>
                        </div>
                      </div>

                      <span
                        suppressHydrationWarning
                        className="font-mono text-xs font-bold text-slate-700"
                      >
                        {new Date(session.lastActiveAt).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/60 px-3.5 py-2.5">
                  <span className="text-xs font-medium text-slate-500">
                    No other devices currently signed in
                  </span>
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    0 OTHER SESSIONS
                  </span>
                </div>
              )}
            </div>

            {/* Last Sign In Activity */}
            <div className="border-t border-dashed border-slate-100 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/60 px-3.5 py-2.5 text-slate-700">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Last Sign In Activity
                </span>
                {initialUser?.last_sign_in_at ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-slate-200/80 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                      {lastSignInDevice}
                    </span>
                    <span
                      suppressHydrationWarning
                      className="font-mono text-xs font-bold text-slate-800"
                    >
                      {new Date(initialUser.last_sign_in_at).toLocaleString()}
                    </span>
                  </div>
                ) : (
                  <span className="font-mono text-xs font-bold text-slate-800">
                    N/A
                  </span>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </m.div>

      {/* 2. Notification Preferences (Customer Only) */}
      <m.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.04, ease: CARD_EASE }}
      >
        <Card className="relative overflow-hidden rounded-2xl border-slate-200/60 bg-white shadow-sm">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-6 top-0 h-[2px] w-12 select-none bg-red-600"
          />
          <CardHeader className="pb-2">
            <CardTitle className="flex flex-wrap items-center text-xs font-black uppercase tracking-tight text-slate-900">
              <Bell className="mr-1.5 h-4 w-4 shrink-0 text-slate-400" />
              NOTIFICATION PREFERENCES{" "}
              <span className="mx-1.5 font-bold normal-case text-red-600">/</span>{" "}
              <span className="font-bold normal-case text-slate-500">
                通知設定
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-3">
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-100 bg-slate-50/50">
              {CUSTOMER_PREFERENCE_ITEMS.map((item) => {
                const Icon = item.icon;
                const isChecked = preferences[item.key];
                const isBusy = savingKey === item.key;

                return (
                  <div
                    key={item.key}
                    className="flex items-center justify-between gap-4 p-3.5 transition-colors hover:bg-slate-50/90 sm:px-4"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-600">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p
                          id={`notif-label-${item.key}`}
                          className="text-xs font-bold uppercase tracking-wider text-slate-800"
                        >
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-[11px] font-medium leading-relaxed text-slate-500">
                          {item.description}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={isChecked}
                      aria-labelledby={`notif-label-${item.key}`}
                      disabled={Boolean(savingKey)}
                      onClick={() => void handleTogglePreference(item.key)}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${
                        isChecked ? "bg-slate-700" : "bg-slate-300"
                      }`}
                    >
                      <span className="sr-only">
                        {isChecked ? "On" : "Off"}
                      </span>
                      <span
                        className={`pointer-events-none block h-5 w-5 rounded-full bg-white shadow-xs transition-transform duration-200 ${
                          isChecked ? "translate-x-5" : "translate-x-0"
                        }`}
                      />
                      {isBusy && (
                        <span className="sr-only">Saving...</span>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </m.div>

      {/* 3. Security Settings */}
      <m.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.08, ease: CARD_EASE }}
      >
        <Card className="relative overflow-hidden rounded-2xl border-slate-200/60 bg-white shadow-sm">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-6 top-0 h-[2px] w-12 select-none bg-red-600"
          />
          <CardHeader className="pb-2">
            <CardTitle className="flex flex-wrap items-center text-xs font-black uppercase tracking-tight text-slate-900">
              <Shield className="mr-1.5 h-4 w-4 shrink-0 text-slate-400" />
              SECURITY SETTINGS{" "}
              <span className="mx-1.5 font-bold normal-case text-red-600">/</span>{" "}
              <span className="font-bold normal-case text-slate-500">
                セキュリティ
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pt-3">
            <Alert className="flex items-start rounded-xl border-red-100 bg-red-50/30 p-3.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <AlertDescription className="ml-2 text-xs font-medium leading-relaxed text-slate-600">
                Keep your account credentials confidential. Update your password periodically to safeguard your transactions.
              </AlertDescription>
            </Alert>

            <div className="border-t border-dashed border-slate-100 pt-4">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-800">
                    <Lock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    Update Security Password
                  </h4>
                  <p className="mt-0.5 text-[11px] font-medium text-slate-400">
                    Ensure a strong combination of keys to prevent unauthorized profile breaches.
                  </p>
                </div>
                <Button
                  asChild
                  variant="outline"
                  className="h-10 w-full rounded-full border-slate-200 bg-white px-5 text-xs font-bold uppercase tracking-wider text-slate-800 shadow-sm hover:border-slate-300 hover:bg-slate-100 hover:text-slate-950 sm:h-9 sm:w-auto"
                >
                  <Link href="/auth/change-password">Change Password</Link>
                </Button>
              </div>
            </div>

            <div className="border-t border-dashed border-slate-100 pt-4">
              <div className="text-xs font-medium leading-relaxed text-slate-400">
                <p className="mb-3">Last password change:</p>
                <div className="mt-1 space-y-2">
                  {passwordHistory && passwordHistory.length > 0 ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/60 px-3.5 py-2.5 text-slate-700 transition-colors hover:bg-slate-50/90">
                      <span className="select-none text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        PASSWORD CHANGED
                      </span>

                      <span
                        suppressHydrationWarning
                        className="font-mono text-xs font-bold text-slate-800"
                      >
                        {new Date(passwordHistory[0].created_at).toLocaleString()}
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center justify-center rounded-xl border border-dashed border-slate-200 px-3 py-5 text-center text-slate-400">
                      <span className="text-xs font-medium uppercase tracking-wider">
                        No password change history available
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </m.div>

      {/* 4. Account Deletion (Danger Zone) */}
      <m.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.12, ease: CARD_EASE }}
      >
        <Card className="relative overflow-hidden rounded-2xl border-red-200/80 bg-white shadow-sm">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-6 top-0 h-[2px] w-12 select-none bg-red-600"
          />
          <CardHeader className="pb-2">
            <CardTitle className="flex flex-wrap items-center text-xs font-black uppercase tracking-tight text-red-700">
              <AlertTriangle className="mr-1.5 h-4 w-4 shrink-0 text-red-600" />
              ACCOUNT DELETION{" "}
              <span className="mx-1.5 font-bold normal-case text-red-600">/</span>{" "}
              <span className="font-bold normal-case text-slate-500">
                アカウント削除
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pt-3">
            <div className="rounded-xl border border-red-100 bg-red-50/40 p-4">
              <p className="text-xs font-semibold text-slate-800">
                Permanently erase your Hikaru Bouken customer account
              </p>
              <p className="mt-1 text-[11px] font-medium leading-relaxed text-slate-600">
                Deleting your account permanently removes your profile, saved addresses, saved payment methods, wishlist, cart, and notification settings. You cannot delete your account while you have active/unpaid orders or linked payment methods.
              </p>
            </div>

            <div className="flex flex-col justify-between gap-3 border-t border-dashed border-red-100 pt-4 sm:flex-row sm:items-center">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-400">
                MULTI-STEP IDENTITY VERIFICATION REQUIRED
              </span>
              <Button
                asChild
                variant="destructive"
                className="h-10 w-full rounded-full bg-red-600 px-6 text-xs font-bold uppercase tracking-wider text-white hover:bg-red-700 hover:text-white sm:w-auto"
              >
                <Link href="/auth/delete-account">
                  <Trash2 className="mr-2 h-3.5 w-3.5" />
                  Delete Account
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </m.div>
    </div>
  );
}