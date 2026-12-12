"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { m } from "motion/react";
import { toast } from "sonner";
import { audiowide } from "@/lib/fonts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  ShieldCheck,
  ShieldAlert,
  History,
  Mail,
  Calendar,
  Monitor,
  Smartphone,
  Tablet,
  LogOut,
  RefreshCw,
  Globe,
  Clock,
  UserCheck,
  AlertCircle,
  Wifi,
  PowerOff,
  KeyRound,
} from "lucide-react";
import {
  getAdminSettingsTelemetry,
  revokeAdminOtherSessions,
  revokeSingleAdminSession,
  signOutCurrentAdminSession,
  unlinkAdminDevice,
  type AdminSessionRecord,
  type AdminSettingsTelemetry,
} from "@/app/actions/admin-settings";
import type { SessionDeviceType } from "@/lib/account/session-device";
import { cn } from "@/lib/utils";

const CYBER_EASE = [0.22, 1, 0.36, 1] as const;

type SessionScopeFilter = "all" | "own" | "team";

interface AdminSettingsContentProps {
  initialData: AdminSettingsTelemetry;
}

function DeviceIcon({
  type,
  className,
}: {
  type: SessionDeviceType;
  className?: string;
}) {
  if (type === "mobile") return <Smartphone className={className} />;
  if (type === "tablet") return <Tablet className={className} />;
  return <Monitor className={className} />;
}

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "UNAVAILABLE";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "UNAVAILABLE";
  return d.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function formatRelativeTime(iso: string, referenceIso: string): string {
  const target = Date.parse(iso);
  const now = Date.parse(referenceIso);
  if (!Number.isFinite(target) || !Number.isFinite(now)) return "ACTIVE";

  const diffSec = Math.max(0, Math.floor((now - target) / 1000));
  if (diffSec < 60) return "JUST NOW";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}M AGO`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}H AGO`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}D AGO`;
}

function reindexSessions(sessions: AdminSessionRecord[]): AdminSessionRecord[] {
  const ordered = [...sessions].sort((a, b) => {
    const timeA = Date.parse(a.signedInAt) || 0;
    const timeB = Date.parse(b.signedInAt) || 0;
    if (timeA !== timeB) return timeA - timeB;
    return a.id.localeCompare(b.id);
  });
  return ordered.map((item, idx) => ({
    ...item,
    slotNumber: idx + 1,
  }));
}

export function AdminSettingsContent({ initialData }: AdminSettingsContentProps) {
  const router = useRouter();
  const [telemetry, setTelemetry] = useState<AdminSettingsTelemetry>(initialData);
  const [scopeFilter, setScopeFilter] = useState<SessionScopeFilter>("all");
  const [isSyncing, setIsSyncing] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [isRevokingOthers, startRevokeOthers] = useTransition();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [isUnlinkDialogOpen, setIsUnlinkDialogOpen] = useState(false);
  const [unlinkPassword, setUnlinkPassword] = useState("");
  const [unlinkError, setUnlinkError] = useState<string | null>(null);
  const [isUnlinking, setIsUnlinking] = useState(false);
  const [unlinkComplete, setUnlinkComplete] = useState(false);
  const [unlinkCountdown, setUnlinkCountdown] = useState<number | null>(null);

  useEffect(() => {
    if (unlinkCountdown === null) return;
    if (unlinkCountdown <= 0) {
      router.replace("/panel/login?error=device_linked");
      router.refresh();
      return;
    }
    const timer = window.setTimeout(
      () => setUnlinkCountdown((value) => (value === null ? null : value - 1)),
      1000,
    );
    return () => window.clearTimeout(timer);
  }, [unlinkCountdown, router]);

  const handleUnlinkDevice = async () => {
    if (isUnlinking || unlinkComplete) return;
    setIsUnlinking(true);
    setUnlinkError(null);
    try {
      const result = await unlinkAdminDevice(unlinkPassword);
      if (!result.success) {
        setUnlinkError(result.error || "The device could not be unlinked.");
        setIsUnlinking(false);
        return;
      }
      setUnlinkComplete(true);
      setUnlinkPassword("");
      setUnlinkCountdown(result.logoutAfterSeconds ?? 5);
    } catch {
      setUnlinkError("An unexpected error occurred. The device is still linked.");
      setIsUnlinking(false);
    }
  };

  const closeUnlinkDialog = () => {
    if (isUnlinking || unlinkComplete) return;
    setIsUnlinkDialogOpen(false);
    setUnlinkPassword("");
    setUnlinkError(null);
  };

  // Sinkronkan nomor urut aktif ke AdminHeader & tab lain secara instan
  useEffect(() => {
    if (typeof window === "undefined") return;
    const payload = {
      slotNumber: telemetry.currentAdmin.slotNumber,
      activeCount: telemetry.sessions.length,
    };
    window.dispatchEvent(
      new CustomEvent("hibi:admin-sessions-updated", { detail: payload }),
    );
    if (typeof BroadcastChannel !== "undefined") {
      const ch = new BroadcastChannel("hibi-admin-sessions");
      ch.postMessage(payload);
      ch.close();
    }
  }, [telemetry.currentAdmin.slotNumber, telemetry.sessions.length]);

  const sessionCounts = useMemo(() => {
    const all = telemetry.sessions.length;
    const own = telemetry.sessions.filter((s) => s.isOwnAccount).length;
    const team = telemetry.sessions.filter((s) => !s.isOwnAccount).length;
    return { all, own, team };
  }, [telemetry.sessions]);

  const filteredSessions = useMemo(() => {
    if (scopeFilter === "own") {
      return telemetry.sessions.filter((s) => s.isOwnAccount);
    }
    if (scopeFilter === "team") {
      return telemetry.sessions.filter((s) => !s.isOwnAccount);
    }
    return telemetry.sessions;
  }, [telemetry.sessions, scopeFilter]);

  const activeCurrentSession = useMemo(
    () => filteredSessions.find((s) => s.isCurrent) || null,
    [filteredSessions],
  );

  const secondarySessions = useMemo(
    () => filteredSessions.filter((s) => !s.isCurrent),
    [filteredSessions],
  );

  const ownOtherSessionsCount = useMemo(
    () => telemetry.sessions.filter((s) => !s.isCurrent && s.isOwnAccount).length,
    [telemetry.sessions],
  );

  const uniqueAdminCount = useMemo(() => {
    const ids = new Set(telemetry.sessions.map((s) => s.userId));
    return ids.size;
  }, [telemetry.sessions]);

  const handleSyncTelemetry = async () => {
    if (isSyncing) return;
    setIsSyncing(true);
    try {
      const fastRes = await fetch("/api/admin/sessions", {
        method: "GET",
        cache: "no-store",
      });
      if (fastRes.ok) {
        const fastJson = await fastRes.json();
        if (fastJson?.success && fastJson?.data) {
          setTelemetry((prev) => ({
            ...prev,
            currentAdmin: {
              ...prev.currentAdmin,
              slotNumber: fastJson.data.slotNumber ?? prev.currentAdmin.slotNumber,
            },
            sessions: fastJson.data.sessions ?? prev.sessions,
            serverTime: fastJson.data.serverTime ?? prev.serverTime,
          }));
          toast.success("Admin sessions and operator queue synced.");
          return;
        }
      }

      const res = await getAdminSettingsTelemetry();
      if (!res.success || !res.data) {
        toast.error(res.error || "Failed to refresh session telemetry.");
        return;
      }
      setTelemetry(res.data);
      toast.success("Admin sessions and operator queue synced.");
    } catch {
      toast.error("An unexpected error occurred while syncing sessions.");
    } finally {
      setIsSyncing(false);
    }
  };

  const handleRevokeOthers = () => {
    startRevokeOthers(async () => {
      const res = await revokeAdminOtherSessions();
      if (!res.success) {
        toast.error(res.error || "Failed to sign out other devices.");
        return;
      }
      setTelemetry((prev) => {
        const remaining = reindexSessions(
          prev.sessions.filter((s) => s.isCurrent || !s.isOwnAccount),
        );
        const current = remaining.find((s) => s.isCurrent);
        return {
          ...prev,
          currentAdmin: {
            ...prev.currentAdmin,
            slotNumber: current?.slotNumber ?? 1,
          },
          sessions: remaining,
        };
      });
      toast.success("All other sessions on your account have been signed out.");
      router.refresh();
    });
  };

  const handleRevokeSingle = async (target: AdminSessionRecord) => {
    if (revokingId) return;
    setRevokingId(target.id);
    try {
      const postRes = await fetch("/api/admin/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "revoke",
          targetSessionId: target.sessionId,
          targetUserId: target.userId,
          targetDeviceLabel: target.deviceLabel,
        }),
      });
      const res = postRes.ok
        ? await postRes.json()
        : await revokeSingleAdminSession(
            target.sessionId,
            target.userId,
            target.deviceLabel,
          );
      if (!res.success) {
        toast.error(res.error || "Failed to terminate device session.");
        return;
      }
      setTelemetry((prev) => {
        const remaining = reindexSessions(
          prev.sessions.filter((s) => s.id !== target.id),
        );
        const current = remaining.find((s) => s.isCurrent);
        return {
          ...prev,
          currentAdmin: {
            ...prev.currentAdmin,
            slotNumber: current?.slotNumber ?? 1,
          },
          sessions: remaining,
        };
      });
      toast.success(
        `Terminated session NO. ${String(target.slotNumber).padStart(2, "0")} (${target.adminName}).`,
      );
      router.refresh();
    } catch {
      toast.error("Failed to terminate device session.");
    } finally {
      setRevokingId(null);
    }
  };

  const handleSignOutCurrent = async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    try {
      const postRes = await fetch("/api/admin/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "signout" }),
        keepalive: true,
      });
      const res = postRes.ok
        ? await postRes.json()
        : await signOutCurrentAdminSession();
      if (!res.success) {
        setIsSigningOut(false);
        toast.error(res.error || "Failed to sign out.");
        return;
      }
      if (typeof BroadcastChannel !== "undefined") {
        const ch = new BroadcastChannel("hibi-admin-sessions");
        ch.postMessage({ refresh: true });
        ch.close();
      }
      router.replace("/auth/login");
      router.refresh();
    } catch {
      setIsSigningOut(false);
      toast.error("Failed to sign out.");
    }
  };

  const currentSlotPadded = String(
    Math.max(1, telemetry.currentAdmin.slotNumber),
  ).padStart(2, "0");

  return (
    <div className="space-y-7">
      {/* HUD Telemetry Control Bar */}
      <m.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: CYBER_EASE }}
        className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 rounded-[8px] border border-slate-200/90 bg-white/95 px-5 py-4 shadow-2xs"
      >
        <div className="flex flex-wrap items-center gap-3">
          <span
            className={`${audiowide.className} rounded-[4px] bg-slate-100 border border-slate-200 px-2 py-0.5 text-[9px] tracking-wider text-slate-700`}
          >
            SESSION.HUD
          </span>
          <Wifi className="h-4 w-4 text-emerald-600 shrink-0" />
          <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-700">
            YOUR SLOT:{" "}
            <span className="rounded-[4px] bg-slate-700 px-2 py-0.5 text-white font-black">
              NO. {currentSlotPadded}
            </span>
          </span>
          <span className="rounded-[4px] bg-slate-100 border border-slate-200 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-slate-600">
            {String(telemetry.sessions.length).padStart(2, "0")} ACTIVE{" "}
            {telemetry.sessions.length === 1 ? "SESSION" : "SESSIONS"} ·{" "}
            {uniqueAdminCount} {uniqueAdminCount > 1 ? "ADMINS" : "ADMIN"}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3">
          <div
            role="tablist"
            aria-label="Session scope filter"
            className="inline-flex items-center rounded-[6px] border border-slate-200 bg-slate-50 p-0.5"
          >
            {(
              [
                { id: "all", label: "ALL SESSIONS", count: sessionCounts.all },
                { id: "own", label: "MY DEVICES", count: sessionCounts.own },
                { id: "team", label: "OTHER ADMINS", count: sessionCounts.team },
              ] as const
            ).map((tab) => {
              const isSelected = scopeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setScopeFilter(tab.id)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-[4px] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer",
                    isSelected
                      ? "bg-slate-700 text-white shadow-2xs"
                      : "text-slate-600 hover:text-slate-900",
                  )}
                >
                  <span>{tab.label}</span>
                  <span
                    className={cn(
                      "rounded-[3px] px-1 py-0.2 text-[9px] font-black",
                      isSelected
                        ? "bg-slate-600 text-white"
                        : "bg-slate-200/80 text-slate-700",
                    )}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isSyncing}
            onClick={() => void handleSyncTelemetry()}
            className="h-9 rounded-[6px] border-slate-200 bg-white px-3.5 font-mono text-[10px] font-bold uppercase text-slate-700 hover:border-slate-400 hover:bg-slate-100 hover:text-slate-950 transition-all shadow-none inline-flex items-center justify-center"
          >
            <span className="inline-flex items-center justify-center gap-1.5 leading-none">
              <RefreshCw
                className={cn(
                  "h-3.5 w-3.5 shrink-0 block origin-center",
                  isSyncing && "animate-spin",
                )}
              />
              <span className="leading-none tracking-wider -mr-[0.05em]">
                SYNC
              </span>
            </span>
          </Button>
        </div>
      </m.div>

      {/* Linked Device & Unlink Control */}
      <m.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.04, ease: CYBER_EASE }}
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
                <DeviceIcon type={telemetry.deviceBinding.deviceType} className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate text-sm font-black text-slate-900">
                    {telemetry.deviceBinding.deviceLabel}
                  </p>
                  <span className="rounded-[4px] border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[9px] font-black uppercase tracking-wider text-emerald-800">
                    DEVICE LOCKED
                  </span>
                </div>
                <p className="mt-1 text-xs font-medium text-slate-600">
                  {telemetry.deviceBinding.browser} · {telemetry.deviceBinding.os}
                </p>
                <p className="mt-1 font-mono text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  Linked {formatDateTime(telemetry.deviceBinding.linkedAt)} · Last seen {formatDateTime(telemetry.deviceBinding.lastSeenAt)}
                </p>
                <p className="mt-2 max-w-2xl text-xs leading-relaxed text-slate-600">
                  This administrator account can only be used from this browser profile. To move it to another device, unlink this device here first.
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setUnlinkError(null);
                setIsUnlinkDialogOpen(true);
              }}
              className="h-9 shrink-0 rounded-[6px] border-red-200 bg-red-50/70 px-4 font-mono text-[10px] font-black uppercase tracking-wider text-[#E10600] shadow-none hover:bg-[#E10600] hover:text-white"
            >
              <PowerOff className="mr-2 h-3.5 w-3.5" />
              UNLINK DEVICE
            </Button>
          </CardContent>
        </Card>
      </m.div>

      {/* 1. Active Session & Device Management */}
      <m.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.05, ease: CYBER_EASE }}
      >
        <Card className="relative shadow-2xs border-slate-200/90 rounded-[8px] overflow-hidden bg-white/95">
          <span className="absolute top-0 left-0 h-[3px] w-24 bg-[#E10600]" />
          <CardHeader className="bg-slate-50/70 border-b border-slate-200/80 py-4 px-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <CardTitle className="text-xs font-black text-slate-900 tracking-wider flex items-center uppercase">
              <span
                className={`${audiowide.className} rounded-[4px] bg-slate-100 border border-slate-200 text-slate-700 text-[9px] px-2 py-0.5 mr-2.5`}
              >
                SES
              </span>
              <Monitor className="h-4 w-4 text-[#E10600] mr-2 shrink-0" />
              SESSION MANAGEMENT <span className="text-[#E10600] mx-2 font-bold normal-case">/</span>
              <span className="normal-case font-bold text-slate-500">
                {"\u30bb\u30c3\u30b7\u30e7\u30f3\u7ba1\u7406"}
              </span>
            </CardTitle>

            <div className="flex flex-wrap items-center gap-2.5">
              {ownOtherSessionsCount > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isRevokingOthers}
                  onClick={handleRevokeOthers}
                  className="h-8 rounded-[6px] border-slate-200 bg-white px-3 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-700 hover:border-slate-400 hover:bg-slate-100 hover:text-slate-950 shadow-none"
                >
                  {isRevokingOthers ? "REVOKING..." : "SIGN OUT OTHER DEVICES"}
                </Button>
              )}

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isSigningOut}
                onClick={() => void handleSignOutCurrent()}
                className="h-8 rounded-[6px] border-red-200 bg-red-50/60 px-3 font-mono text-[10px] font-bold uppercase tracking-wider text-[#E10600] hover:bg-[#E10600] hover:text-white transition-colors shadow-none inline-flex items-center gap-1.5"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>{isSigningOut ? "SIGNING OUT..." : "SIGN OUT"}</span>
              </Button>
            </div>
          </CardHeader>

          <CardContent className="p-6 space-y-6">
            {/* Active Scope Summary Banner */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">
                VIEWING:{" "}
                <span className="text-slate-900 font-black">
                  {scopeFilter === "all"
                    ? "ALL ACTIVE SESSIONS"
                    : scopeFilter === "own"
                      ? "MY ACCOUNT DEVICES"
                      : "OTHER ADMINISTRATOR ACCOUNTS"}
                </span>
              </span>
              <span className="rounded-[4px] bg-slate-100 border border-slate-200 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-600">
                SHOWING {filteredSessions.length} OF {telemetry.sessions.length}
              </span>
            </div>

            {/* Current Active Session Highlight Box (Shown in ALL & MY DEVICES) */}
            {activeCurrentSession && (
              <div className="rounded-[8px] border border-slate-200/90 bg-slate-50/70 p-5 space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                  <div className="flex items-start gap-4">
                    {/* Slot Number Badge Box */}
                    <div
                      className={cn(
                        "relative flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-[6px] border shadow-2xs",
                        activeCurrentSession.slotNumber === 1
                          ? "bg-slate-700 border-slate-700 text-white"
                          : "bg-white border-slate-300 text-slate-900",
                      )}
                    >
                      <span
                        className={cn(
                          "font-mono text-[8px] font-bold uppercase tracking-widest leading-none",
                          activeCurrentSession.slotNumber === 1
                            ? "text-slate-300"
                            : "text-slate-400",
                        )}
                      >
                        NO.
                      </span>
                      <span
                        className={`${audiowide.className} text-sm leading-none mt-0.5`}
                      >
                        {String(activeCurrentSession.slotNumber).padStart(2, "0")}
                      </span>
                    </div>

                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-emerald-700">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                          CURRENT SESSION
                        </span>
                        <span className="rounded-[4px] border border-slate-200 bg-white px-2 py-0.5 font-mono text-[9px] font-bold uppercase text-slate-700">
                          OPERATOR NO.{" "}
                          {String(activeCurrentSession.slotNumber).padStart(2, "0")}
                        </span>
                        <span className="rounded-[4px] border border-slate-200 bg-white px-2 py-0.5 font-mono text-[9px] font-bold uppercase text-slate-600">
                          {activeCurrentSession.deviceType}
                        </span>
                        {activeCurrentSession.sessionId && (
                          <span className="rounded-[4px] border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-[9px] font-bold text-slate-500">
                            SID: {activeCurrentSession.sessionId.slice(0, 8)}...
                          </span>
                        )}
                      </div>

                      <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                        <DeviceIcon
                          type={activeCurrentSession.deviceType}
                          className="h-4 w-4 text-[#E10600] shrink-0"
                        />
                        <span>{activeCurrentSession.deviceLabel}</span>
                      </h3>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] font-semibold text-slate-600">
                        <span className="inline-flex items-center gap-1.5 text-slate-800 font-bold">
                          <UserCheck className="h-3.5 w-3.5 text-[#E10600]" />
                          {activeCurrentSession.adminName} ({activeCurrentSession.adminEmail})
                        </span>
                        <span>OS: {activeCurrentSession.os}</span>
                        <span className="inline-flex items-center gap-1">
                          <Globe className="h-3 w-3 text-slate-400" />
                          IP: {activeCurrentSession.ipAddress}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Login & Active Timestamps */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2 rounded-[6px] border border-slate-200/80 bg-white px-4 py-3 shrink-0">
                    <div>
                      <p className="font-mono text-[9px] font-bold uppercase tracking-wider text-slate-400">
                        SIGNED IN AT
                      </p>
                      <p
                        suppressHydrationWarning
                        className="font-mono text-[11px] font-bold text-slate-800 mt-0.5"
                      >
                        {formatDateTime(activeCurrentSession.signedInAt)}
                      </p>
                    </div>
                    <div className="border-t sm:border-t-0 lg:border-t border-slate-100 pt-2 sm:pt-0 lg:pt-2">
                      <p className="font-mono text-[9px] font-bold uppercase tracking-wider text-slate-400">
                        QUEUE PRIORITY
                      </p>
                      <p className="font-mono text-[11px] font-bold text-emerald-700 mt-0.5">
                        ACTIVE #
                        {String(activeCurrentSession.slotNumber).padStart(2, "0")}{" "}
                        · ONLINE NOW
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Secondary / Filtered Device Cards */}
            {secondarySessions.length > 0 ? (
              <div className="space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">
                    {scopeFilter === "team"
                      ? "ACTIVE OTHER ADMINISTRATOR SESSIONS"
                      : "OTHER DETECTED DEVICES & SESSIONS"}
                  </span>
                  <span className="rounded-[4px] bg-slate-100 border border-slate-200 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-600">
                    {secondarySessions.length}{" "}
                    {secondarySessions.length === 1 ? "SESSION" : "SESSIONS"}
                  </span>
                </div>

                <div className="grid gap-3.5 md:grid-cols-2">
                  {secondarySessions.map((item) => {
                    const itemSlotPadded = String(item.slotNumber).padStart(
                      2,
                      "0",
                    );
                    return (
                      <div
                        key={item.id}
                        className="group relative flex flex-col justify-between gap-4 rounded-[8px] border border-slate-200/90 bg-white p-4 transition-all hover:border-slate-300 hover:shadow-xs"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            <div
                              className={cn(
                                "flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-[6px] border",
                                item.slotNumber === 1
                                  ? "bg-slate-700 border-slate-700 text-white"
                                  : "bg-slate-50 border-slate-200 text-slate-800",
                              )}
                            >
                              <span
                                className={cn(
                                  "font-mono text-[7px] font-bold uppercase leading-none",
                                  item.slotNumber === 1
                                    ? "text-slate-300"
                                    : "text-slate-400",
                                )}
                              >
                                NO.
                              </span>
                              <span
                                className={`${audiowide.className} text-xs leading-none mt-0.5`}
                              >
                                {itemSlotPadded}
                              </span>
                            </div>

                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={cn(
                                    "rounded-[4px] border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase",
                                    item.isOwnAccount
                                      ? "border-slate-200 bg-slate-100 text-slate-700"
                                      : "border-amber-200 bg-amber-50 text-amber-800",
                                  )}
                                >
                                  {item.isOwnAccount ? "MY DEVICE" : "ADMIN TEAM"}
                                </span>
                                <span className="rounded-[4px] border border-emerald-200 bg-emerald-50/80 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-emerald-700">
                                  {formatRelativeTime(
                                    item.lastActiveAt,
                                    telemetry.serverTime,
                                  )}
                                </span>
                              </div>

                              <p className="text-xs font-bold text-slate-900 truncate flex items-center gap-1.5">
                                <DeviceIcon
                                  type={item.deviceType}
                                  className="h-3.5 w-3.5 text-slate-500 shrink-0"
                                />
                                <span className="truncate">{item.deviceLabel}</span>
                              </p>
                              <p className="font-mono text-[11px] font-semibold text-slate-700 truncate">
                                {item.adminName} ·{" "}
                                <span className="text-slate-500">
                                  {item.adminEmail}
                                </span>
                              </p>
                            </div>
                          </div>

                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={revokingId === item.id}
                            onClick={() => void handleRevokeSingle(item)}
                            title="Terminate this device session"
                            className="h-7 rounded-[6px] border-slate-200 bg-white px-2.5 font-mono text-[9px] font-bold uppercase text-slate-600 hover:border-red-200 hover:bg-red-50 hover:text-[#E10600] shadow-none shrink-0 inline-flex items-center gap-1"
                          >
                            <PowerOff className="h-3 w-3" />
                            <span>
                              {revokingId === item.id ? "..." : "REVOKE"}
                            </span>
                          </Button>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-100 font-mono text-[10px] text-slate-500">
                          <span>
                            {item.os} · {item.ipAddress}
                          </span>
                          <span
                            suppressHydrationWarning
                            className="inline-flex items-center gap-1 font-bold text-slate-700"
                          >
                            <Clock className="h-3 w-3 text-slate-400" />
                            {formatDateTime(item.lastActiveAt)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-dashed border-slate-200 bg-slate-50/60 px-5 py-4">
                <span className="text-xs font-medium text-slate-600">
                  {scopeFilter === "team"
                    ? "No other administrator accounts are currently signed in."
                    : scopeFilter === "own"
                      ? "No secondary devices detected for your administrator account."
                      : "No other active devices or administrator sessions detected."}
                </span>
                <span className="rounded-[4px] bg-slate-100 border border-slate-200 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-slate-500">
                  {scopeFilter === "team" ? "0 TEAM SESSIONS" : "0 OTHER DEVICES"}
                </span>
              </div>
            )}
          </CardContent>
        </Card>
      </m.div>

      {/* 2. Admin Account & Security Information (2 Columns, No Password Change) */}
      <m.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.1, ease: CYBER_EASE }}
        className="grid grid-cols-1 lg:grid-cols-2 gap-6"
      >
        {/* Admin Credentials */}
        <Card className="relative shadow-2xs border-slate-200/90 rounded-[8px] overflow-hidden bg-white/95">
          <span className="absolute top-0 left-0 h-[3px] w-16 bg-[#E10600]" />
          <CardHeader className="bg-slate-50/70 border-b border-slate-200/80 py-4 px-6">
            <CardTitle className="text-xs font-black text-slate-900 tracking-wider flex items-center uppercase">
              <span
                className={`${audiowide.className} rounded-[4px] bg-slate-100 border border-slate-200 text-slate-700 text-[9px] px-2 py-0.5 mr-2.5`}
              >
                ACC
              </span>
              <ShieldCheck className="h-4 w-4 text-[#E10600] mr-2 shrink-0" />
              ADMIN ACCOUNT <span className="text-[#E10600] mx-2 font-bold normal-case">/</span>
              <span className="normal-case font-bold text-slate-500">
                {"\u7ba1\u7406\u8005\u30a2\u30ab\u30a6\u30f3\u30c8"}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pt-5 px-6 pb-6">
            <div className="flex items-center gap-3.5 border-b border-slate-100 pb-4">
              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-[6px] shrink-0">
                <UserCheck className="h-4 w-4 text-[#E10600]" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-mono text-[9px] font-bold text-slate-400 uppercase tracking-[0.18em]">
                  ADMINISTRATOR IDENTITY
                </p>
                <div className="flex flex-wrap items-center gap-2 mt-0.5">
                  <p className="font-mono text-xs font-bold text-slate-900">
                    {telemetry.currentAdmin.name}
                  </p>
                  <span className="rounded-[4px] bg-slate-700 px-1.5 py-0.5 font-mono text-[9px] font-bold text-white uppercase">
                    NO. {currentSlotPadded}
                  </span>
                  <span className="rounded-[4px] bg-slate-100 border border-slate-200 px-1.5 py-0.5 font-mono text-[9px] font-bold text-slate-600 uppercase">
                    ROLE: ADMIN
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3.5 border-b border-slate-100 pb-4">
              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-[6px] shrink-0">
                <Mail className="h-4 w-4 text-[#E10600]" />
              </div>
              <div className="min-w-0">
                <p className="font-mono text-[9px] font-bold text-slate-400 uppercase tracking-[0.18em]">
                  EMAIL ADDRESS
                </p>
                <p className="font-mono text-xs font-bold text-slate-900 mt-0.5 truncate">
                  {telemetry.currentAdmin.email || "\u2014"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3.5 pt-0.5">
              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-[6px] shrink-0">
                <Calendar className="h-4 w-4 text-[#E10600]" />
              </div>
              <div>
                <p className="font-mono text-[9px] font-bold text-slate-400 uppercase tracking-[0.18em]">
                  LAST SIGN IN &amp; DEVICE
                </p>
                <p
                  suppressHydrationWarning
                  className="text-xs font-bold font-mono text-slate-900 mt-0.5 uppercase"
                >
                  {formatDateTime(telemetry.currentAdmin.lastSignInAt)}
                </p>
                <p className="font-mono text-[10px] font-semibold text-slate-500 mt-0.5">
                  {telemetry.currentAdmin.lastSignInDevice}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Security & Clearance Status */}
        <Card className="relative shadow-2xs border-slate-200/90 rounded-[8px] overflow-hidden bg-white/95 flex flex-col justify-between">
          <div>
            <span className="absolute top-0 left-0 h-[3px] w-16 bg-[#FFE600]" />
            <CardHeader className="bg-slate-50/70 border-b border-slate-200/80 py-4 px-6">
              <CardTitle className="text-xs font-black text-slate-900 tracking-wider flex items-center uppercase">
                <span
                  className={`${audiowide.className} rounded-[4px] bg-slate-100 border border-slate-200 text-slate-700 text-[9px] px-2 py-0.5 mr-2.5`}
                >
                  SEC
                </span>
                <ShieldAlert className="h-4 w-4 text-[#E10600] mr-2 shrink-0" />
                SECURITY &amp; CLEARANCE <span className="text-[#E10600] mx-2 font-bold normal-case">/</span>
                <span className="normal-case font-bold text-slate-500">
                  {"\u30bb\u30ad\u30e5\u30ea\u30c6\u30a3\u60c5\u5831"}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 pt-5 px-6 pb-6">
              <Alert className="border-red-200 border-l-4 border-l-[#E10600] bg-red-50/50 text-slate-900 rounded-[8px]">
                <AlertCircle className="h-4 w-4 text-[#E10600]" />
                <AlertTitle className="font-mono font-black text-[11px] tracking-wider uppercase text-[#E10600] mb-1">
                  PRIVILEGED ACCESS NOTICE // ROOT CLEARANCE
                </AlertTitle>
                <AlertDescription className="text-slate-700 text-xs leading-relaxed normal-case font-medium">
                  Your account holds full administrative access to store records, orders,
                  and system controls. Audit active device sessions regularly and revoke
                  any unrecognized terminals immediately.
                </AlertDescription>
              </Alert>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="rounded-[6px] border border-slate-200/80 bg-slate-50/70 p-3.5">
                  <div className="flex items-center gap-2">
                    <KeyRound className="h-3.5 w-3.5 text-emerald-700" />
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      SESSION GUARD
                    </span>
                  </div>
                  <p className="font-mono text-xs font-black text-emerald-700 mt-1">
                    HEARTBEAT ACTIVE
                  </p>
                </div>

                <div className="rounded-[6px] border border-slate-200/80 bg-slate-50/70 p-3.5">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-3.5 w-3.5 text-slate-600" />
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      OPERATOR ORDER
                    </span>
                  </div>
                  <p className="font-mono text-xs font-black text-slate-800 mt-1">
                    AUTO-REINDEXED
                  </p>
                </div>
              </div>
            </CardContent>
          </div>
        </Card>
      </m.div>

      {/* 3. Enriched Authentication & Login Audit History */}
      <m.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.14, ease: CYBER_EASE }}
      >
        <Card className="relative shadow-2xs border-slate-200/90 rounded-[8px] overflow-hidden bg-white/95">
          <span className="absolute top-0 left-0 h-[3px] w-20 bg-[#E10600]" />
          <CardHeader className="bg-slate-50/70 border-b border-slate-200/80 py-4 px-6 flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="text-xs font-black text-slate-900 tracking-wider flex items-center uppercase">
              <span
                className={`${audiowide.className} rounded-[4px] bg-slate-100 border border-slate-200 text-slate-700 text-[9px] px-2 py-0.5 mr-2.5`}
              >
                LOG
              </span>
              <History className="h-4 w-4 text-[#E10600] mr-2 shrink-0" />
              LOGIN AUDIT HISTORY <span className="text-[#E10600] mx-2 font-bold normal-case">/</span>
              <span className="normal-case font-bold text-slate-500">
                {"\u30ed\u30b0\u30a4\u30f3\u5c65\u6b74"}
              </span>
            </CardTitle>
            <span className="rounded-[4px] bg-slate-100 border border-slate-200 px-2.5 py-0.5 font-mono text-[10px] font-bold text-slate-600 uppercase">
              {telemetry.loginHistory.length} RECENT EVENTS
            </span>
          </CardHeader>

          <CardContent className="p-6">
            <div className="bg-white rounded-[8px] border border-slate-200/90 overflow-hidden">
              <div className="hidden md:grid md:grid-cols-12 gap-4 px-5 py-3 bg-slate-50/80 border-b border-slate-200/80 font-mono text-[10px] font-bold text-slate-500 uppercase tracking-[0.16em]">
                <div className="col-span-4">ADMIN / ACCOUNT</div>
                <div className="col-span-4">DEVICE &amp; NETWORK</div>
                <div className="col-span-2">STATUS</div>
                <div className="col-span-2 text-right">TIMESTAMP</div>
              </div>

              {telemetry.loginHistory.length > 0 ? (
                <div className="divide-y divide-slate-100 max-h-[544px] overflow-y-auto">
                  {telemetry.loginHistory.map((entry) => (
                    <div
                      key={entry.id}
                      className="group relative grid grid-cols-1 md:grid-cols-12 md:items-center gap-3 md:gap-4 px-5 py-4 text-xs hover:bg-slate-50/80 transition-colors"
                    >
                      <span className="absolute left-0 top-0 bottom-0 w-0.5 bg-[#E10600] opacity-0 group-hover:opacity-100 transition-opacity" />

                      {/* Admin Identity */}
                      <div className="md:col-span-4 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />
                          <span className="font-bold text-slate-900 truncate">
                            {entry.adminName}
                          </span>
                          <span className="rounded-[4px] bg-slate-100 border border-slate-200 px-1.5 py-0.5 font-mono text-[9px] font-bold text-slate-600 uppercase shrink-0">
                            {entry.isOwnAccount ? "YOU" : "ADMIN"}
                          </span>
                        </div>
                        {entry.adminEmail && (
                          <p className="font-mono text-[11px] text-slate-500 truncate pl-3.5 mt-0.5">
                            {entry.adminEmail}
                          </p>
                        )}
                      </div>

                      {/* Device & IP */}
                      <div className="md:col-span-4 flex items-center gap-2.5 min-w-0">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] border border-slate-200 bg-slate-50 text-slate-600">
                          <DeviceIcon type={entry.deviceType} className="h-3.5 w-3.5" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-slate-800 truncate">
                            {entry.deviceLabel}
                          </p>
                          <p className="font-mono text-[10px] font-semibold text-slate-500 truncate">
                            {entry.os} · {entry.ipAddress}
                          </p>
                        </div>
                      </div>

                      {/* Status */}
                      <div className="md:col-span-2">
                        <span className="inline-flex items-center rounded-[4px] bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 font-mono text-[9px] font-black uppercase">
                          AUTH_OK
                        </span>
                      </div>

                      {/* Timestamp */}
                      <div className="md:col-span-2 md:text-right">
                        <span
                          suppressHydrationWarning
                          className="font-mono text-[11px] text-slate-600 font-bold uppercase tracking-wider"
                        >
                          {formatDateTime(entry.createdAt)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-8 text-center">
                  <p className="font-mono text-xs font-bold uppercase tracking-wider text-slate-400">
                    NO LOGIN HISTORY RECORDED // {"\u5c65\u6b74\u306a\u3057"}
                  </p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </m.div>
      {isUnlinkDialogOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeUnlinkDialog();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-device-unlink-title"
            className="w-full max-w-md overflow-hidden rounded-[10px] border border-slate-300 bg-white shadow-2xl"
          >
            <div className="h-[3px] w-full bg-[#E10600]" />
            <div className="border-b border-slate-200 bg-slate-50 px-5 py-4">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-[#E10600]" />
                <h2 id="admin-device-unlink-title" className="font-mono text-xs font-black uppercase tracking-wider text-slate-900">
                  Confirm Device Unlink
                </h2>
              </div>
              <p className="mt-1 font-mono text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                SECURITY ACTION // PASSWORD RE-AUTHENTICATION
              </p>
            </div>

            <div className="space-y-4 p-5">
              {unlinkComplete ? (
                <div className="space-y-3 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700">
                    <ShieldCheck className="h-6 w-6" />
                  </div>
                  <p className="text-sm font-black text-slate-900">Device successfully unlinked</p>
                  <p className="text-xs leading-relaxed text-slate-600">
                    This session is being closed. The next successful admin login can claim a new device.
                  </p>
                  <p className="font-mono text-2xl font-black tabular-nums text-[#E10600]">
                    00:0{Math.max(0, unlinkCountdown ?? 0)}
                  </p>
                  <p className="font-mono text-[9px] font-bold uppercase tracking-widest text-slate-400">
                    Secure logout in progress
                  </p>
                </div>
              ) : (
                <>
                  <div className="rounded-[7px] border border-amber-200 bg-amber-50/70 p-3 text-xs leading-relaxed text-amber-900">
                    Unlinking immediately removes this device lock and signs out this browser. You will need to sign in again on the device you want to link next.
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="unlink-admin-password" className="font-mono text-[10px] font-black uppercase tracking-wider text-slate-600">
                      Current account password
                    </label>
                    <input
                      id="unlink-admin-password"
                      type="password"
                      autoComplete="current-password"
                      value={unlinkPassword}
                      onChange={(event) => setUnlinkPassword(event.target.value)}
                      disabled={isUnlinking}
                      className="h-10 w-full rounded-[6px] border border-slate-300 bg-slate-50 px-3 text-sm text-slate-900 outline-none transition focus:border-[#E10600] focus:ring-2 focus:ring-red-100 disabled:opacity-60"
                      placeholder="Enter your password"
                    />
                  </div>
                  {unlinkError && (
                    <p role="alert" className="rounded-[6px] border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                      {unlinkError}
                    </p>
                  )}
                  <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={closeUnlinkDialog}
                      disabled={isUnlinking}
                      className="h-9 rounded-[6px] border-slate-300 px-4 font-mono text-[10px] font-bold uppercase tracking-wider shadow-none"
                    >
                      CANCEL
                    </Button>
                    <Button
                      type="button"
                      onClick={() => void handleUnlinkDevice()}
                      disabled={isUnlinking || !unlinkPassword}
                      className="h-9 rounded-[6px] bg-[#E10600] px-4 font-mono text-[10px] font-black uppercase tracking-wider text-white shadow-none hover:bg-red-700 disabled:opacity-60"
                    >
                      {isUnlinking ? (
                        <><RefreshCw className="mr-2 h-3.5 w-3.5 animate-spin" /> UNLINKING...</>
                      ) : (
                        "CONFIRM & LOG OUT"
                      )}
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