"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { audiowide } from "@/lib/fonts";
import { m } from "motion/react";
import { Lock, ShieldCheck } from "lucide-react";
import { HikaruLogoMinimal } from "@/components/ui/hikaru-logo";
import { NotificationCenter } from "@/components/notifications/notification-center";
import { cn } from "@/lib/utils";

const CYBER_EASE = [0.22, 1, 0.36, 1] as const;
const POLL_INTERVAL_MS = 5_000;
const CHANNEL_NAME = "hibi-admin-sessions";

interface AdminHeaderProps {
  user: {
    id: string;
    name: string | null;
    role: string;
  } | null;
  initialSlotNumber?: number;
  initialActiveCount?: number;
  sessionManagementEnabled?: boolean;
}

export function AdminHeader({
  user,
  initialSlotNumber = 1,
  initialActiveCount = 1,
  sessionManagementEnabled = true,
}: AdminHeaderProps) {
  const [mounted] = useState(true);
  const [slotNumber, setSlotNumber] = useState<number>(initialSlotNumber);
  const [activeCount, setActiveCount] = useState<number>(initialActiveCount);
  const abortRef = useRef<AbortController | null>(null);
  const inFlightRef = useRef(false);

  const syncSlotOrder = useCallback(async () => {
    if (!user || inFlightRef.current) return;
    if (typeof document !== "undefined" && document.visibilityState !== "visible") {
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    inFlightRef.current = true;

    try {
      const res = await fetch("/api/admin/sessions", {
        method: "GET",
        cache: "no-store",
        signal: controller.signal,
      });
      if (!res.ok) return;
      const json = await res.json();
      if (json?.success && json?.data) {
        if (typeof json.data.slotNumber === "number") {
          setSlotNumber(json.data.slotNumber);
        }
        if (typeof json.data.activeCount === "number") {
          setActiveCount(json.data.activeCount);
        }
      }
    } catch (err) {
      if ((err as { name?: string })?.name !== "AbortError") {
        // Ignore transient network errors
      }
    } finally {
      inFlightRef.current = false;
    }
  }, [user]);

  useEffect(() => {
    if (!user || !sessionManagementEnabled) return;

    // Kirim POST heartbeat ringan sekali saat mount tanpa memblokir render
    const heartbeatController = new AbortController();
    void fetch("/api/admin/sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "heartbeat" }),
      signal: heartbeatController.signal,
    }).catch(() => {});

    queueMicrotask(() => {
      void syncSlotOrder();
    });

    const channel =
      typeof BroadcastChannel !== "undefined"
        ? new BroadcastChannel(CHANNEL_NAME)
        : null;

    if (channel) {
      channel.onmessage = (event: MessageEvent) => {
        const data = event.data as {
          slotNumber?: number;
          activeCount?: number;
          refresh?: boolean;
        };
        if (typeof data?.slotNumber === "number") {
          setSlotNumber(data.slotNumber);
        }
        if (typeof data?.activeCount === "number") {
          setActiveCount(data.activeCount);
        }
        if (data?.refresh) {
          queueMicrotask(() => {
      void syncSlotOrder();
    });
        }
      };
    }

    const handleCustomUpdate = (event: Event) => {
      const customEvent = event as CustomEvent<{
        slotNumber?: number;
        activeCount?: number;
      }>;
      if (typeof customEvent.detail?.slotNumber === "number") {
        setSlotNumber(customEvent.detail.slotNumber);
      }
      if (typeof customEvent.detail?.activeCount === "number") {
        setActiveCount(customEvent.detail.activeCount);
      }
    };

    const handleResume = () => {
      if (document.visibilityState === "visible") {
        queueMicrotask(() => {
      void syncSlotOrder();
    });
      }
    };

    window.addEventListener("hibi:admin-sessions-updated", handleCustomUpdate);
    window.addEventListener("focus", handleResume);
    document.addEventListener("visibilitychange", handleResume);

    const interval = window.setInterval(() => {
      queueMicrotask(() => {
      void syncSlotOrder();
    });
    }, POLL_INTERVAL_MS);

    return () => {
      heartbeatController.abort();
      abortRef.current?.abort();
      inFlightRef.current = false;
      channel?.close();
      window.removeEventListener(
        "hibi:admin-sessions-updated",
        handleCustomUpdate,
      );
      window.removeEventListener("focus", handleResume);
      document.removeEventListener("visibilitychange", handleResume);
      window.clearInterval(interval);
    };
  }, [user, syncSlotOrder, sessionManagementEnabled]);

  const displayName = user?.name ?? "Admin";
  const paddedSlot = String(Math.max(1, slotNumber)).padStart(2, "0");
  const paddedTotal = String(Math.max(1, activeCount)).padStart(2, "0");
  const isPrimaryAdmin = slotNumber === 1;

  return (
    <header className="sticky top-0 z-50 w-full bg-white/95 backdrop-blur-md border-b border-slate-200/90">
      {/* Top Animated Endfield Laser Strip */}
      <div className="h-[2px] w-full bg-slate-100 flex overflow-hidden">
        <m.div
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.6, ease: CYBER_EASE }}
          style={{ originX: 0 }}
          className="h-full w-36 bg-[#E10600]"
        />
        <m.div
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.45, delay: 0.15, ease: CYBER_EASE }}
          style={{ originX: 0 }}
          className="h-full w-10 bg-[#FFE600]"
        />
      </div>

      <div className="max-w-[1600px] mx-auto px-6 lg:px-10">
        <div className="flex h-16 items-center justify-between">
          <div className="flex items-center gap-5">
            <Link
              href="/admin/dashboard"
              className="transition-opacity hover:opacity-90"
            >
              <HikaruLogoMinimal />
            </Link>

            <div className="hidden lg:flex items-center gap-2.5 pl-5 border-l border-slate-200/80 font-mono text-[10px] tracking-[0.24em] text-slate-400 uppercase select-none">
              <span className="h-1.5 w-1.5 bg-[#E10600] animate-pulse" />
              <span>NTK-2099 // CTRL-HUB</span>
              <span className="text-slate-300">/</span>
              <span className="font-sans font-bold text-slate-500">
                {"\u7ba1\u7406\u4e2d\u67a2"}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-4">
            {/* Admin Area & Live Active Operator Counter */}
            <div className="hidden md:inline-flex items-center gap-2.5 rounded-[8px] bg-slate-50 border border-slate-200/90 px-3 py-1.5 relative select-none">
              <m.span
                initial={{ opacity: 0, x: -3, y: -3 }}
                animate={{ opacity: 1, x: 0, y: 0 }}
                transition={{ duration: 0.4, ease: CYBER_EASE }}
                className="absolute top-1 left-1 h-1.5 w-1.5 rounded-tl-xs border-t border-l border-[#E10600]"
              />
              <m.span
                initial={{ opacity: 0, x: 3, y: 3 }}
                animate={{ opacity: 1, x: 0, y: 0 }}
                transition={{ duration: 0.4, ease: CYBER_EASE }}
                className="absolute bottom-1 right-1 h-1.5 w-1.5 rounded-br-xs border-b border-r border-slate-400"
              />
              <span
                className={`${audiowide.className} rounded-[4px] bg-[#FFE600] text-slate-950 text-[9px] px-1.5 py-0.5 leading-none tracking-widest`}
              >
                {paddedTotal}
              </span>
              <ShieldCheck className="h-3.5 w-3.5 text-[#E10600]" />
              <span className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-900 flex items-center">
                {sessionManagementEnabled ? "OPERATOR AREA" : "ADMIN AREA"}
                <span className="text-[#E10600] mx-1.5 font-bold normal-case">
                  /
                </span>
                <span className="font-bold text-slate-500 normal-case tracking-normal">
                  {"\u7ba1\u7406"}
                </span>
              </span>
            </div>

            {mounted && user && <NotificationCenter />}

            {/* Non-Dropdown Active Admin Slot Badge (NO. 01, NO. 02, ...) */}
            {sessionManagementEnabled && mounted && user && (
              <Link
                href="/admin/settings"
                title={`Active Operator #${paddedSlot} of ${paddedTotal} — Open Session Settings`}
                className="group relative overflow-hidden flex items-center gap-3 px-3 h-11 rounded-[8px] border border-slate-200/90 bg-slate-50/70 hover:bg-white hover:border-slate-300 transition-all select-none"
              >
                <span className="absolute bottom-0 left-0 h-[2px] w-0 bg-[#E10600] transition-all duration-300 group-hover:w-full" />

                <div
                  className={cn(
                    "relative h-8 min-w-[2.4rem] px-2 rounded-[6px] border flex flex-col items-center justify-center shrink-0 transition-colors",
                    isPrimaryAdmin
                      ? "bg-slate-700 border-slate-700 text-white"
                      : "bg-slate-100 border-slate-300 text-slate-800",
                  )}
                >
                  <span
                    className={cn(
                      "absolute top-0 right-0 h-1.5 w-1.5 rounded-bl-[2px]",
                      isPrimaryAdmin ? "bg-[#FFE600]" : "bg-[#E10600]",
                    )}
                  />
                  <span
                    className={cn(
                      "font-mono text-[7px] font-bold uppercase tracking-widest leading-none",
                      isPrimaryAdmin ? "text-slate-300" : "text-slate-400",
                    )}
                  >
                    NO.
                  </span>
                  <span
                    className={`${audiowide.className} text-xs leading-none tracking-wider mt-0.5`}
                  >
                    {paddedSlot}
                  </span>
                </div>

                <div className="hidden sm:flex flex-col items-start leading-tight text-left">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-900">
                      {displayName}
                    </span>
                    <span
                      className={cn(
                        "rounded-[4px] border px-1.5 py-0.5 font-mono text-[8px] font-black uppercase leading-none",
                        isPrimaryAdmin
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-slate-200 bg-slate-100 text-slate-600",
                      )}
                    >
                      #{paddedSlot}
                    </span>
                  </div>
                  <span className="text-[9px] font-mono text-slate-500 font-semibold uppercase tracking-[0.18em] mt-0.5">
                    OP // UNIT-{paddedSlot} OF {paddedTotal}
                  </span>
                </div>
              </Link>
            )}

            {!sessionManagementEnabled && mounted && user && (
              <Link
                href="/admin/settings"
                title="Linked Administrator Device — Open Device Security Settings"
                className="group relative overflow-hidden flex items-center gap-3 px-3 h-11 rounded-[8px] border border-slate-200/90 bg-slate-50/70 hover:bg-white hover:border-slate-300 transition-all duration-200 active:scale-[0.99] select-none"
              >
                <span className="absolute bottom-0 left-0 h-[2px] w-0 bg-[#E10600] transition-all duration-300 group-hover:w-full" />

                <div className="relative h-8 min-w-[2.4rem] px-2 rounded-[6px] border border-emerald-200 bg-emerald-50 text-emerald-800 flex flex-col items-center justify-center shrink-0 transition-colors group-hover:border-emerald-300">
                  <span className="absolute top-0 right-0 h-1.5 w-1.5 rounded-bl-[2px] bg-emerald-500" />
                  <Lock className="h-3.5 w-3.5 text-emerald-700" />
                  <span className="font-mono text-[7px] font-black uppercase tracking-widest leading-none mt-0.5">
                    LOCK
                  </span>
                </div>

                <div className="hidden sm:flex flex-col items-start leading-tight text-left">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-900">
                      {displayName}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-[4px] border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 font-mono text-[8px] font-black uppercase leading-none text-emerald-700">
                      <span className="h-1 w-1 rounded-full bg-emerald-500 animate-pulse" />
                      LINKED
                    </span>
                  </div>
                  <span className="text-[9px] font-mono text-slate-500 font-semibold uppercase tracking-[0.18em] mt-0.5">
                    NODE // DEVICE-LOCKED
                  </span>
                </div>
              </Link>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}