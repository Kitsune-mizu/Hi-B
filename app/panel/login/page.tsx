"use client";

import { Suspense, useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Audiowide } from "next/font/google";
import { AnimatePresence, m, MotionConfig } from "motion/react";
import { CyberCursor } from "@/components/auth/cyber-cursor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Shield, ShieldAlert, Lock, Loader2, ArrowLeft } from "lucide-react";
import { signInUser } from "@/app/actions/auth-actions";
import { getSafeRedirectPath } from "@/lib/helpers/auth-redirect";

const audiowide = Audiowide({
  weight: "400",
  subsets: ["latin"],
});

const CYBER_EASE = [0.22, 1, 0.36, 1] as const;
const LOCKOUT_STORAGE_KEY = "hibi_admin_panel_lockout_v1";

interface LockoutState {
  failedAttempts: number;
  lockoutUntil: number | null;
  lastError: string | null;
}

function getLockoutDurationSeconds(attempts: number): number {
  if (attempts < 2) return 0;
  if (attempts === 2) return 60;
  if (attempts === 3) return 15 * 60;
  return 30 * 60;
}

function getLockoutTierLabel(attempts: number): string {
  if (attempts <= 2) return "TIER-01 // 1 MIN";
  if (attempts === 3) return "TIER-02 // 15 MIN";
  return "TIER-MAX // 30 MIN";
}

function getShortLockoutTier(attempts: number): string {
  if (attempts <= 2) return "TIER-01";
  if (attempts === 3) return "TIER-02";
  return "TIER-MAX";
}

function getRestrictionSummary(attempts: number): string {
  if (attempts === 2) return "Portal login restricted for 1 minute.";
  if (attempts === 3) return "Portal restriction escalated to 15 minutes.";
  return "Maximum threshold exceeded. Portal restricted for 30 minutes.";
}

function formatCountdown(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function persistLockoutState(state: LockoutState): void {
  try {
    if (state.failedAttempts === 0 && !state.lockoutUntil && !state.lastError) {
      window.localStorage.removeItem(LOCKOUT_STORAGE_KEY);
      return;
    }
    window.localStorage.setItem(LOCKOUT_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Abaikan jika storage diblokir browser
  }
}

function AdminPanelLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const error = searchParams.get("error");
  const [isLoading, setIsLoading] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockoutUntil, setLockoutUntil] = useState<number | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(
    error === "invalid"
      ? "Invalid email or password"
      : error === "unauthorized"
        ? "You are not authorized to access admin panel"
        : null,
  );

  // Pulihkan state peringatan & lockout dari localStorage (tahan hard refresh)
  useEffect(() => {
    const syncTimer = window.setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(LOCKOUT_STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw) as Partial<LockoutState>;
        const attempts =
          typeof parsed.failedAttempts === "number" && parsed.failedAttempts > 0
            ? parsed.failedAttempts
            : 0;
        const until =
          typeof parsed.lockoutUntil === "number" ? parsed.lockoutUntil : null;
        const savedError =
          typeof parsed.lastError === "string" && parsed.lastError.length > 0
            ? parsed.lastError
            : null;

        setFailedAttempts(attempts);
        if (savedError) {
          setErrorMessage(savedError);
        } else if (attempts > 0) {
          setErrorMessage("Invalid email or password");
        }

        if (until && until > Date.now()) {
          setLockoutUntil(until);
          setRemainingSeconds(Math.max(1, Math.ceil((until - Date.now()) / 1000)));
        } else if (until) {
          setLockoutUntil(null);
          setRemainingSeconds(0);
          persistLockoutState({
            failedAttempts: attempts,
            lockoutUntil: null,
            lastError: savedError,
          });
        }
      } catch {
        // Abaikan jika JSON tidak valid
      }
    }, 0);

    return () => window.clearTimeout(syncTimer);
  }, []);

  // Interval hitung mundur per detik saat lockout aktif
  useEffect(() => {
    if (!lockoutUntil) return;

    const tick = () => {
      const diff = Math.ceil((lockoutUntil - Date.now()) / 1000);
      if (diff <= 0) {
        setRemainingSeconds(0);
        setLockoutUntil(null);
        try {
          const raw = window.localStorage.getItem(LOCKOUT_STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw) as LockoutState;
            persistLockoutState({
              failedAttempts: parsed.failedAttempts ?? 0,
              lockoutUntil: null,
              lastError: parsed.lastError ?? null,
            });
          }
        } catch {
          // Abaikan jika JSON tidak valid
        }
      } else {
        setRemainingSeconds(diff);
      }
    };

    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [lockoutUntil]);

  const isLocked = remainingSeconds > 0;
  const formattedCountdown = formatCountdown(remainingSeconds);

  function registerFailedAttempt(baseError: string) {
    if (/unavailable|connect|network|fetch failed|timed out/i.test(baseError)) {
      setErrorMessage(baseError);
      return;
    }

    const nextAttempts = failedAttempts + 1;
    const durationSec = getLockoutDurationSeconds(nextAttempts);

    if (durationSec > 0) {
      const until = Date.now() + durationSec * 1000;
      setFailedAttempts(nextAttempts);
      setLockoutUntil(until);
      setRemainingSeconds(durationSec);
      setErrorMessage(baseError);
      persistLockoutState({
        failedAttempts: nextAttempts,
        lockoutUntil: until,
        lastError: baseError,
      });
    } else {
      setFailedAttempts(nextAttempts);
      setErrorMessage(baseError);
      persistLockoutState({
        failedAttempts: nextAttempts,
        lockoutUntil: null,
        lastError: baseError,
      });
    }
  }

  async function handleAdminLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isLocked) return;

    setIsLoading(true);

    const formData = new FormData(e.currentTarget);
    const email = ((formData.get("email") as string) || "").trim();
    const password = (formData.get("password") as string) || "";

    try {
      const result = await signInUser(email, password, "admin");

      if (!result.success) {
        registerFailedAttempt(result.error || "Invalid email or password");
        setIsLoading(false);
        if (result.redirectTo) {
          const safeTarget = getSafeRedirectPath(result.redirectTo, "/panel/login");
          setTimeout(() => router.push(safeTarget), 800);
        }
        return;
      }

      // Hapus seluruh peringatan & lockout hanya setelah login berhasil
      setFailedAttempts(0);
      setLockoutUntil(null);
      setRemainingSeconds(0);
      setErrorMessage(null);
      persistLockoutState({
        failedAttempts: 0,
        lockoutUntil: null,
        lastError: null,
      });

      window.dispatchEvent(new CustomEvent("auth:force-refresh"));
      const target = getSafeRedirectPath(result.redirectTo, "/admin/dashboard");
      window.location.href = target;
    } catch (err) {
      console.error("[Panel Login] Error:", err);
      registerFailedAttempt("An error occurred during login");
      setIsLoading(false);
    }
  }

  return (
    <MotionConfig reducedMotion="user">
      <CyberCursor variant="dark" />
      <div className="h-dvh w-full overflow-hidden flex flex-col lg:flex-row bg-[#050507] text-white">
        {/* Left Panel - Admin Branding, Kanji (管) & Live Background Countdown */}
        <div className="hidden lg:flex lg:w-1/2 h-full bg-[#08080b] border-r border-neutral-900 flex-col justify-between p-10 xl:p-12 relative overflow-hidden">
          {/* Neo-Tokyo Architectural Structural Guide Lines (Left Panel) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-6 xl:left-8 w-px bg-neutral-900"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-[92px] h-px bg-neutral-900"
          >
            <m.span
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.55, ease: CYBER_EASE }}
              style={{ originX: 0 }}
              className="absolute left-11 xl:left-14 -top-[0.5px] h-[2px] w-14 bg-[#E10600]"
            />
            <span className="absolute left-[20.5px] xl:left-[28.5px] -top-[7px] font-mono text-[10px] text-[#E10600]">
              +
            </span>
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-[52px] h-px bg-neutral-900"
          >
            <span className="absolute left-[20.5px] xl:left-[28.5px] -top-[7px] font-mono text-[10px] text-neutral-600">
              +
            </span>
          </div>

          {/* Cyber Circuit Trace Lines (Animated Path Draw) */}
          <svg
            aria-hidden="true"
            viewBox="0 0 460 110"
            fill="none"
            className="pointer-events-none absolute left-6 xl:left-8 top-[92px] w-[420px] xl:w-[460px] h-[110px]"
          >
            <m.path
              d="M 105 0 L 145 40 L 460 40"
              stroke="#E10600"
              strokeOpacity="0.45"
              strokeWidth="1"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.75, ease: CYBER_EASE }}
            />
            <m.circle
              cx="145"
              cy="40"
              r="2.5"
              fill="#737373"
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.35, delay: 0.25, ease: CYBER_EASE }}
            />

            <m.path
              d="M 18 0 L 72 54 L 460 54"
              stroke="#404040"
              strokeOpacity="0.7"
              strokeWidth="1"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.85, delay: 0.08, ease: CYBER_EASE }}
            />
            <m.circle
              cx="72"
              cy="54"
              r="3"
              fill="#E10600"
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 0.85 }}
              transition={{ duration: 0.35, delay: 0.2, ease: CYBER_EASE }}
            />

            <m.path
              d="M 295 54 L 330 88 L 460 88"
              stroke="#404040"
              strokeOpacity="0.55"
              strokeWidth="1"
              strokeDasharray="4 4"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.65, delay: 0.25, ease: CYBER_EASE }}
            />
          </svg>

          {/* Top Brand & Telemetry */}
          <m.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: CYBER_EASE }}
            className="relative z-10 flex items-center justify-between"
          >
            <Link href="/" className="flex flex-col">
              <span
                className={`${audiowide.className} text-xl tracking-[0.16em] text-white leading-none`}
              >
                HIKARU BOUKEN
              </span>
              <span className="mt-1.5 font-mono text-[10px] tracking-[0.28em] text-neutral-500 uppercase">
                管理認証 // ADMIN PORTAL
              </span>
            </Link>

            <div className="flex items-center gap-2 font-mono text-[10px] tracking-[0.22em] text-neutral-500 uppercase">
              <span className="font-bold text-[#E10600]">+</span>
              <span>SYS-ADMIN</span>
            </div>
          </m.div>

          {/* Center/Right Kanji Watermark (管) + Live Countdown / 00 Display */}
          <div
            aria-hidden="true"
            className="pointer-events-none select-none relative z-10 my-auto flex flex-col items-end pr-2 xl:pr-6"
          >
            <div className="relative flex items-center justify-center">
              {/* Crosshair Axis Lines Behind Kanji */}
              <div className="absolute inset-x-[-36px] xl:inset-x-[-56px] h-px bg-gradient-to-r from-transparent via-neutral-800/90 to-transparent" />
              <div className="absolute inset-y-[-36px] xl:inset-y-[-56px] w-px bg-gradient-to-b from-transparent via-neutral-800/90 to-transparent" />

              <m.div
                animate={{ rotate: 360 }}
                transition={{ duration: 48, repeat: Infinity, ease: "linear" }}
                className={`absolute h-[230px] w-[230px] xl:h-[290px] xl:w-[290px] rounded-full border border-dashed transition-colors duration-300 ${
                  isLocked ? "border-[#E10600]/45" : "border-neutral-800/80"
                }`}
              />
              <div
                className={`absolute h-[165px] w-[165px] xl:h-[210px] xl:w-[210px] rounded-full border transition-colors duration-300 ${
                  isLocked ? "border-[#E10600]/25" : "border-neutral-800/60"
                }`}
              />

              <m.span
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.6, ease: CYBER_EASE }}
                className={`font-heading text-[220px] xl:text-[280px] font-black leading-none tracking-tighter transition-colors duration-300 ${
                  isLocked ? "text-[#E10600]/[0.08]" : "text-white/[0.035]"
                }`}
              >
                管
              </m.span>

              <AnimatePresence mode="wait">
                <m.span
                  key={isLocked ? "locked" : "ready"}
                  initial={{ opacity: 0, scale: 0.88, y: 6 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.92 }}
                  transition={{ duration: 0.35, ease: CYBER_EASE }}
                  className={`${audiowide.className} absolute rounded-2xl px-4 py-2 xl:px-5 xl:py-2.5 leading-none tabular-nums ${
                    isLocked
                      ? "border border-[#E10600]/65 bg-[#120608]/95 text-2xl xl:text-3xl tracking-[0.16em] text-[#E10600] shadow-[0_0_40px_rgba(225,6,0,0.28)]"
                      : "bg-[#FFE600] text-2xl xl:text-3xl tracking-[0.22em] text-black"
                  }`}
                >
                  {isLocked ? formattedCountdown : "00"}
                </m.span>
              </AnimatePresence>
            </div>

            <m.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.45, delay: 0.2 }}
              className={`mt-4 flex items-center gap-2 font-mono text-[10px] tracking-[0.22em] uppercase transition-colors duration-300 ${
                isLocked ? "text-[#E10600]/85" : "text-neutral-600"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 ${
                  isLocked ? "animate-pulse bg-[#E10600]" : "bg-[#E10600]/80"
                }`}
              />
              <span>
                {isLocked
                  ? `LOCKOUT.ACTIVE // 管 ${getShortLockoutTier(failedAttempts)}`
                  : "COMMAND.00 // 管 ADMIN-NODE"}
              </span>
            </m.div>
          </div>

          {/* Lower-Left Heading & Description */}
          <m.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.48, delay: 0.12, ease: CYBER_EASE }}
            className="relative z-10 space-y-4"
          >
            <div
              className={`inline-flex items-center gap-2 border px-3 py-1.5 transition-colors duration-300 ${
                isLocked || failedAttempts > 0
                  ? "border-[#E10600]/45 bg-[#E10600]/10 text-[#ff5a54]"
                  : "border-neutral-800 bg-neutral-900/60 text-neutral-300"
              }`}
            >
              {isLocked || failedAttempts > 0 ? (
                <ShieldAlert className="h-3.5 w-3.5 text-[#E10600]" />
              ) : (
                <Shield className="h-3.5 w-3.5 text-[#E10600]" />
              )}
              <span className="font-mono text-[10px] tracking-[0.2em] uppercase">
                {isLocked
                  ? "Security Restriction Active"
                  : failedAttempts > 0
                    ? "Security Warning Active"
                    : "Admin Access Only"}
              </span>
            </div>

            <h1 className="font-heading text-3xl xl:text-4xl font-bold leading-tight text-white">
              Admin Portal
              <br />
              <span className="text-neutral-500">管理ポータル</span>
            </h1>
            <p className="text-sm text-neutral-400 max-w-md leading-relaxed">
              Restricted control terminal. All login attempts are monitored and
              unauthorized access is prohibited.
            </p>
          </m.div>

          {/* Bottom Copyright & Coordinates */}
          <div className="relative z-10 flex items-center justify-between pt-4 font-mono text-[11px] text-neutral-600">
            <span>
              &copy; {new Date().getFullYear()} Hikaru Bouken. All rights reserved.
            </span>
            <span className="hidden xl:inline text-[9px] tracking-[0.22em] uppercase">
              TOKYO-NODE
            </span>
          </div>
        </div>

        {/* Right Panel - Clean Full-Height Login Form (No Scroll) */}
        <div className="flex-1 h-full flex items-center justify-center px-6 sm:px-10 bg-[#050507] relative overflow-hidden">
          {/* Neo-Tokyo Architectural Structural Guide Lines (Right Panel — Aligned with Left Panel) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-6 xl:right-8 w-px bg-neutral-900"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-[92px] h-px bg-neutral-900"
          >
            <span className="absolute right-[20.5px] xl:right-[28.5px] -top-[7px] font-mono text-[10px] text-neutral-600">
              +
            </span>
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-[52px] h-px bg-neutral-900"
          >
            <m.span
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.55, delay: 0.1, ease: CYBER_EASE }}
              style={{ originX: 1 }}
              className="absolute right-11 xl:right-14 -top-[0.5px] h-[2px] w-14 bg-[#E10600]"
            />
            <span className="absolute right-[20.5px] xl:right-[28.5px] -top-[7px] font-mono text-[10px] text-[#E10600]">
              +
            </span>
          </div>

          {/* Lower Cyber Circuit Trace Accent (Right Panel) */}
          <svg
            aria-hidden="true"
            viewBox="0 0 360 72"
            fill="none"
            className="pointer-events-none hidden lg:block absolute right-6 xl:right-8 bottom-[52px] w-[320px] xl:w-[360px] h-[72px]"
          >
            <m.path
              d="M 0 36 L 235 36 L 271 72"
              stroke="#E10600"
              strokeOpacity="0.38"
              strokeWidth="1"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.75, delay: 0.15, ease: CYBER_EASE }}
            />
            <m.circle
              cx="235"
              cy="36"
              r="2.5"
              fill="#737373"
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.3, delay: 0.45, ease: CYBER_EASE }}
            />
            <m.path
              d="M 0 22 L 285 22 L 335 72"
              stroke="#262626"
              strokeWidth="1"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.85, delay: 0.1, ease: CYBER_EASE }}
            />
            <m.circle
              cx="285"
              cy="22"
              r="3"
              fill="#E10600"
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 0.8 }}
              transition={{ duration: 0.3, delay: 0.5, ease: CYBER_EASE }}
            />
            <m.path
              d="M 0 54 L 115 54 L 133 72"
              stroke="#262626"
              strokeWidth="1"
              strokeDasharray="4 4"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.65, delay: 0.25, ease: CYBER_EASE }}
            />
          </svg>

          {/* Mobile/Tablet Background Indicator (< lg) */}
          <div
            aria-hidden="true"
            className="pointer-events-none select-none absolute inset-x-0 top-6 flex items-center justify-center lg:hidden"
          >
            <span className="font-heading text-[140px] font-black leading-none text-white/[0.025]">
              管
            </span>
            <m.span
              key={isLocked ? "m-locked" : "m-ready"}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.35, ease: CYBER_EASE }}
              className={`${audiowide.className} absolute rounded-xl px-3 py-1 text-base tabular-nums ${
                isLocked
                  ? "border border-[#E10600]/60 bg-[#120608]/95 tracking-[0.16em] text-[#E10600]"
                  : "bg-[#FFE600] tracking-[0.22em] text-black"
              }`}
            >
              {isLocked ? formattedCountdown : "00"}
            </m.span>
          </div>

          <m.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.06, ease: CYBER_EASE }}
            className="relative z-10 w-full max-w-md"
          >
            {/* Architectural Corner Framing Ticks */}
            <m.span
              aria-hidden="true"
              initial={{ opacity: 0, x: -4, y: -4 }}
              animate={{ opacity: 1, x: 0, y: 0 }}
              transition={{ duration: 0.4, delay: 0.16, ease: CYBER_EASE }}
              className="pointer-events-none absolute -top-4 -left-4 h-3 w-3 border-t border-l border-[#E10600]/70"
            />
            <m.span
              aria-hidden="true"
              initial={{ opacity: 0, x: 4, y: 4 }}
              animate={{ opacity: 1, x: 0, y: 0 }}
              transition={{ duration: 0.4, delay: 0.16, ease: CYBER_EASE }}
              className="pointer-events-none absolute -bottom-4 -right-4 h-3 w-3 border-b border-r border-neutral-800"
            />

            {/* Mobile Brand Title (Logo Removed, Audiowide Applied) */}
            <div className="lg:hidden mb-6">
              <Link href="/" className="flex flex-col">
                <span
                  className={`${audiowide.className} text-lg tracking-[0.16em] text-white leading-none`}
                >
                  HIKARU BOUKEN
                </span>
                <span className="mt-1 font-mono text-[10px] tracking-[0.26em] text-neutral-500 uppercase">
                  Admin Portal
                </span>
              </Link>
            </div>

            {/* Form Heading */}
            <div className="mb-6">
              <div className="mb-2 flex items-center justify-between border-b border-neutral-900 pb-2 font-mono text-[10px] tracking-[0.22em] text-neutral-500 uppercase">
                <span>
                  {isLocked
                    ? "AUTH.GATE // RESTRICTED"
                    : failedAttempts > 0
                      ? "AUTH.GATE // FLAGGED"
                      : "AUTH.GATE // LEVEL-04"}
                </span>
                <span
                  className={`flex items-center gap-1.5 ${
                    isLocked || failedAttempts > 0 ? "text-[#E10600]" : "text-neutral-400"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full bg-[#E10600] ${
                      isLocked ? "animate-pulse" : ""
                    }`}
                  />
                  {isLocked ? "LOCKED" : failedAttempts > 0 ? "WARNING" : "MONITORED"}
                </span>
              </div>
              <h2 className="font-heading text-2xl font-bold text-white">
                Admin Sign In
              </h2>
              <p className="text-sm text-neutral-400 mt-1">
                Enter your administrator credentials to continue
              </p>
            </div>

            <AnimatePresence mode="wait">
              {/* Restricted Lockout Alert Banner */}
              {isLocked && (
                <m.div
                  key="locked-banner"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.24, ease: CYBER_EASE }}
                  role="alert"
                  className="mb-5 border border-[#E10600]/55 bg-[#E10600]/[0.08] p-3.5"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-[#E10600]/25 pb-1.5 font-mono text-[10px] tracking-[0.18em] text-[#ff5a54] uppercase">
                    <span className="flex items-center gap-1.5 font-semibold">
                      <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-[#E10600]" />
                      RESTRICTED // ACCESS LOCKED
                    </span>
                    <span className="shrink-0 text-[#E10600]">
                      {getLockoutTierLabel(failedAttempts)}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-neutral-300">
                    {getRestrictionSummary(failedAttempts)}
                  </p>
                  {errorMessage && (
                    <p className="mt-1 font-mono text-[10px] tracking-[0.12em] text-[#ff7b76]">
                      Reason: {errorMessage}
                    </p>
                  )}
                </m.div>
              )}

              {/* Persistent Warning Alert */}
              {!isLocked && (errorMessage || failedAttempts > 0) && (
                <m.div
                  key="warning-banner"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.24, ease: CYBER_EASE }}
                  role="alert"
                  className="mb-5 border border-[#E10600]/45 bg-[#E10600]/10 p-3 text-sm text-[#ff4d47]"
                >
                  <p>{errorMessage || "Authentication warning recorded"}</p>
                  {failedAttempts === 1 && (
                    <p className="mt-1 font-mono text-[10px] tracking-[0.14em] text-neutral-300 uppercase">
                      Warning: 1/2 failed attempts — next failure triggers 1m restriction
                    </p>
                  )}
                  {failedAttempts >= 2 && (
                    <p className="mt-1 font-mono text-[10px] tracking-[0.14em] text-neutral-300 uppercase">
                      Restriction lifted — next failed attempt locks portal for{" "}
                      <span className="text-[#ff5a54]">
                        {failedAttempts === 2 ? "15 minutes" : "30 minutes (max)"}
                      </span>
                    </p>
                  )}
                </m.div>
              )}
            </AnimatePresence>

            {/* Login Form */}
            <form onSubmit={handleAdminLogin} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="email" className="text-sm font-medium text-neutral-200">
                  Email Address
                </Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="admin@hikaru.jp"
                  required
                  disabled={isLoading || isLocked}
                  className="h-11 rounded-none border-neutral-800 bg-neutral-900/90 text-white placeholder:text-neutral-600 focus-visible:border-[#E10600] focus-visible:ring-0 disabled:cursor-not-allowed disabled:opacity-45"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password" className="text-sm font-medium text-neutral-200">
                  Password
                </Label>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  required
                  disabled={isLoading || isLocked}
                  className="h-11 rounded-none border-neutral-800 bg-neutral-900/90 text-white placeholder:text-neutral-600 focus-visible:border-[#E10600] focus-visible:ring-0 disabled:cursor-not-allowed disabled:opacity-45"
                />
              </div>

              <Button
                type="submit"
                disabled={isLoading || isLocked}
                className={`group relative h-11 w-full rounded-none font-semibold tracking-wide transition-colors ${
                  isLocked
                    ? "border border-[#E10600]/40 bg-[#E10600]/15 text-[#ff5a54] hover:bg-[#E10600]/15 disabled:opacity-90"
                    : "bg-white text-black hover:bg-neutral-200"
                }`}
              >
                {!isLocked && (
                  <span className="absolute bottom-0 left-0 h-[3px] w-0 bg-[#E10600] transition-all duration-300 group-hover:w-full" />
                )}
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Signing in...
                  </>
                ) : isLocked ? (
                  <>
                    <ShieldAlert className="mr-2 h-4 w-4 text-[#E10600]" />
                    Access Restricted
                  </>
                ) : (
                  <>
                    <Lock className="mr-2 h-4 w-4" />
                    Sign In to Admin
                  </>
                )}
              </Button>
            </form>

            {/* Back to Store Link */}
            <div className="mt-6 border-t border-neutral-900 pt-4 text-center">
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 font-mono text-xs tracking-wider text-neutral-400 transition-colors hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Store
              </Link>
            </div>
          </m.div>
        </div>
      </div>
    </MotionConfig>
  );
}

export default function AdminPanelLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="h-dvh w-full flex items-center justify-center bg-[#050507]">
          <Loader2 className="h-8 w-8 animate-spin text-neutral-500" />
        </div>
      }
    >
      <AdminPanelLoginForm />
    </Suspense>
  );
}