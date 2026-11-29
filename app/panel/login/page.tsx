"use client";

import Link from "next/link";
import { Audiowide } from "next/font/google";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Shield, ShieldAlert, Lock, Loader2, ArrowLeft } from "lucide-react";
import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { signInUser } from "@/app/actions/auth-actions";
import { getSafeRedirectPath } from "@/lib/helpers/auth-redirect";

const audiowide = Audiowide({
  weight: "400",
  subsets: ["latin"],
});

const LOCKOUT_STORAGE_KEY = "hibi_admin_panel_lockout_v1";

interface LockoutState {
  failedAttempts: number;
  lockoutUntil: number | null;
}

function getLockoutDurationSeconds(attempts: number): number {
  if (attempts < 2) return 0;
  if (attempts === 2) return 60; // 1 menit setelah 2x gagal
  if (attempts === 3) return 15 * 60; // 15 menit jika gagal lagi
  return 30 * 60; // 30 menit maksimal
}

function getLockoutTierLabel(attempts: number): string {
  if (attempts <= 2) return "TIER-01 // 1 MIN";
  if (attempts === 3) return "TIER-02 // 15 MIN";
  return "TIER-MAX // 30 MIN";
}

function formatCountdown(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function persistLockoutState(state: LockoutState): void {
  try {
    if (state.failedAttempts === 0 && !state.lockoutUntil) {
      window.localStorage.removeItem(LOCKOUT_STORAGE_KEY);
      return;
    }
    window.localStorage.setItem(LOCKOUT_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Abaikan jika storage diblokir browser
  }
}

export default function AdminPanelLoginPage() {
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

  // Sinkronisasi state lockout dari localStorage saat halaman dimuat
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

        setFailedAttempts(attempts);

        if (until && until > Date.now()) {
          setLockoutUntil(until);
          setRemainingSeconds(Math.max(1, Math.ceil((until - Date.now()) / 1000)));
        } else if (until) {
          setLockoutUntil(null);
          setRemainingSeconds(0);
          persistLockoutState({ failedAttempts: attempts, lockoutUntil: null });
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
        persistLockoutState({ failedAttempts, lockoutUntil: null });
      } else {
        setRemainingSeconds(diff);
      }
    };

    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [lockoutUntil, failedAttempts]);

  const isLocked = remainingSeconds > 0;
  const formattedCountdown = formatCountdown(remainingSeconds);

  function registerFailedAttempt(baseError: string) {
    const nextAttempts = failedAttempts + 1;
    const durationSec = getLockoutDurationSeconds(nextAttempts);

    if (durationSec > 0) {
      const until = Date.now() + durationSec * 1000;
      setFailedAttempts(nextAttempts);
      setLockoutUntil(until);
      setRemainingSeconds(durationSec);
      setErrorMessage(null);
      persistLockoutState({ failedAttempts: nextAttempts, lockoutUntil: until });
    } else {
      setFailedAttempts(nextAttempts);
      setErrorMessage(baseError);
      persistLockoutState({ failedAttempts: nextAttempts, lockoutUntil: null });
    }
  }

  async function handleAdminLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isLocked) return;

    setIsLoading(true);
    setErrorMessage(null);

    const formData = new FormData(e.currentTarget);
    const email = (formData.get("email") as string) || "";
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

      // Reset counter jika login admin berhasil
      setFailedAttempts(0);
      setLockoutUntil(null);
      setRemainingSeconds(0);
      persistLockoutState({ failedAttempts: 0, lockoutUntil: null });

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
    <div className="relative flex min-h-screen flex-col justify-between overflow-hidden bg-[#050507] text-white">
      {/* Dark Neo-Tokyo Cyber Grid & Radial Vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.035)_1px,transparent_1px)] bg-[size:32px_32px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_25%,#050507_85%)]"
      />

      {/* Top Cyber HUD Telemetry Bar */}
      <div
        aria-hidden="true"
        className="pointer-events-none relative z-10 flex items-center justify-between border-b border-neutral-900/90 px-6 py-3 font-mono text-[10px] tracking-[0.25em] text-neutral-500 uppercase sm:px-10"
      >
        <div className="flex items-center gap-2.5">
          <span className="font-bold text-[#E10600]">+</span>
          <span>SYS-ADMIN // RESTRICTED SECTOR</span>
        </div>
        <div className="hidden items-center gap-3 sm:flex">
          <span className="text-neutral-600">管理認証</span>
          <span className="h-3 w-px bg-neutral-800" />
          <span>COMMAND PORTAL</span>
        </div>
      </div>

      {/* Right-Flank Architectural Kanji (管) + Live Countdown / 00 Showcase */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-y-0 right-0 hidden w-[42%] items-center justify-center overflow-hidden lg:flex"
      >
        <div className="relative flex items-center justify-center">
          {/* Concentric Target Rings */}
          <div
            className={`absolute h-[360px] w-[360px] rounded-full border border-dashed transition-colors duration-300 ${
              isLocked ? "border-[#E10600]/45" : "border-neutral-800/80"
            }`}
          />
          <div
            className={`absolute h-[260px] w-[260px] rounded-full border transition-colors duration-300 ${
              isLocked ? "border-[#E10600]/25" : "border-neutral-800/60"
            }`}
          />
          <div className="absolute inset-x-[-60px] h-px bg-gradient-to-r from-transparent via-neutral-800 to-transparent" />
          <div className="absolute inset-y-[-60px] w-px bg-gradient-to-b from-transparent via-neutral-800 to-transparent" />

          {/* Oversized Kanji Watermark (管 = Management / Control) */}
          <span
            className={`font-heading text-[340px] xl:text-[400px] font-black leading-none tracking-tighter transition-colors duration-300 ${
              isLocked ? "text-[#E10600]/[0.07]" : "text-white/[0.03]"
            }`}
          >
            管
          </span>

          {/* Centered Rounded Audiowide Display: Live Red Countdown or Neutral Gray 00 */}
          <span
            className={`${audiowide.className} absolute rounded-2xl border px-5 py-2.5 leading-none tabular-nums transition-all duration-300 ${
              isLocked
                ? "border-[#E10600]/65 bg-[#120608]/95 text-3xl xl:text-4xl tracking-[0.18em] text-[#E10600] shadow-[0_0_40px_rgba(225,6,0,0.28)]"
                : "border-neutral-800 bg-[#08080b] text-4xl xl:text-5xl tracking-[0.24em] text-neutral-700 shadow-[0_0_30px_rgba(0,0,0,0.8)]"
            }`}
          >
            {isLocked ? formattedCountdown : "00"}
          </span>

          {/* Vertical Telemetry Label */}
          <div
            className={`absolute -bottom-14 flex items-center gap-2 font-mono text-[10px] tracking-[0.28em] uppercase transition-colors duration-300 ${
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
                ? `LOCKOUT.ACTIVE // 管 ${getLockoutTierLabel(failedAttempts)}`
                : "COMMAND.00 // 管 ADMIN-NODE"}
            </span>
          </div>
        </div>
      </div>

      {/* Main Centered Admin Login Terminal */}
      <main className="relative z-10 flex flex-1 items-center justify-center px-6 py-10">
        <div className="relative w-full max-w-md">
          {/* Architectural Card Container */}
          <div
            className={`relative border bg-neutral-950/90 p-7 sm:p-9 backdrop-blur-md shadow-[0_24px_60px_rgba(0,0,0,0.85)] transition-colors duration-300 ${
              isLocked ? "border-[#E10600]/50" : "border-neutral-800/90"
            }`}
          >
            {/* Top Crimson Accent Notch & Corner L-Brackets */}
            <div className="absolute -top-[1.5px] left-12 h-[3px] w-16 bg-[#E10600]" />
            <span className="pointer-events-none absolute -top-1 -left-1 h-2.5 w-2.5 border-t-2 border-l-2 border-[#E10600]" />
            <span className="pointer-events-none absolute -bottom-1 -left-1 h-2.5 w-2.5 border-b-2 border-l-2 border-neutral-600" />
            <span className="pointer-events-none absolute -bottom-1 -right-1 h-2.5 w-2.5 border-b-2 border-r-2 border-neutral-600" />

            {/* Card Top Status Strip */}
            <div className="mb-7 flex items-center justify-between border-b border-neutral-900 pb-3 font-mono text-[10px] tracking-[0.22em] text-neutral-500 uppercase">
              <span>{isLocked ? "AUTH.GATE // RESTRICTED" : "AUTH.GATE // LEVEL-04"}</span>
              <span
                className={`flex items-center gap-1.5 ${
                  isLocked ? "text-[#E10600]" : "text-neutral-400"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full bg-[#E10600] ${
                    isLocked ? "animate-pulse" : ""
                  }`}
                />
                {isLocked ? "LOCKED" : "MONITORED"}
              </span>
            </div>

            {/* Brand Emblem & Title */}
            <div className="mb-8 flex flex-col items-center text-center">
              <div className="relative mb-4 flex h-14 w-14 items-center justify-center bg-white shadow-[0_0_25px_rgba(255,255,255,0.08)]">
                <span className="font-heading text-2xl font-bold text-black">
                  光
                </span>
                <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-[#E10600]" />
              </div>
              <span className="font-heading text-xl font-bold tracking-tight text-white leading-none">
                HIKARU BOUKEN
              </span>
              <span className="mt-1.5 font-mono text-[11px] tracking-[0.28em] text-neutral-400 uppercase">
                Admin Portal
              </span>
            </div>

            {/* Security Clearance Tag */}
            <div
              className={`mb-6 flex items-center justify-center gap-2 border py-2 px-3 transition-colors duration-300 ${
                isLocked
                  ? "border-[#E10600]/45 bg-[#E10600]/10 text-[#ff5a54]"
                  : "border-neutral-800/80 bg-neutral-900/50 text-neutral-300"
              }`}
            >
              {isLocked ? (
                <ShieldAlert className="h-3.5 w-3.5 text-[#E10600]" />
              ) : (
                <Shield className="h-3.5 w-3.5 text-[#E10600]" />
              )}
              <span className="font-mono text-[11px] font-medium tracking-[0.2em] uppercase">
                {isLocked ? "Security Restriction Active" : "Admin Access Only"}
              </span>
            </div>

            {/* Restricted Lockout Alert Banner */}
            {isLocked && (
              <div
                role="alert"
                className="relative mb-6 border border-[#E10600]/55 bg-[#E10600]/[0.08] p-4"
              >
                <div className="flex items-center justify-between border-b border-[#E10600]/25 pb-2 font-mono text-[10px] tracking-[0.2em] text-[#ff5a54] uppercase">
                  <span className="flex items-center gap-1.5 font-semibold">
                    <ShieldAlert className="h-3.5 w-3.5 text-[#E10600]" />
                    RESTRICTED // ACCESS LOCKED
                  </span>
                  <span className="text-[#E10600]">{getLockoutTierLabel(failedAttempts)}</span>
                </div>

                <p className="mt-2.5 text-xs leading-relaxed text-neutral-300">
                  {failedAttempts === 2 &&
                    "Authentication failed twice. Portal login is temporarily restricted for 1 minute."}
                  {failedAttempts === 3 &&
                    "Repeated authentication failure detected. Portal restriction escalated to 15 minutes."}
                  {failedAttempts >= 4 &&
                    "Maximum security threshold exceeded. Portal access is restricted for 30 minutes."}
                </p>

                <div className="mt-3 flex items-center justify-between border border-[#E10600]/30 bg-black/50 px-3 py-2">
                  <span className="font-mono text-[10px] tracking-[0.2em] text-neutral-400 uppercase">
                    COOLDOWN REMAINING
                  </span>
                  <span
                    className={`${audiowide.className} text-base tracking-[0.16em] text-[#E10600] tabular-nums`}
                  >
                    {formattedCountdown}
                  </span>
                </div>
              </div>
            )}

            {/* Standard Error Alert (when not locked) */}
            {!isLocked && errorMessage && (
              <div className="mb-6 border border-[#E10600]/40 bg-[#E10600]/10 p-3.5 text-center text-sm text-[#ff4d47]">
                <p>{errorMessage}</p>
                {failedAttempts === 1 && (
                  <p className="mt-1.5 font-mono text-[10px] tracking-[0.16em] text-neutral-400 uppercase">
                    Warning: 1/2 failed attempts — next failure triggers 1m restriction
                  </p>
                )}
              </div>
            )}

            {/* Escalation Notice after Cooldown Ends */}
            {!isLocked && !errorMessage && failedAttempts >= 2 && (
              <div className="mb-6 border border-neutral-800 bg-neutral-900/60 p-3 text-center font-mono text-[10px] tracking-[0.16em] text-neutral-400 uppercase">
                Restriction lifted — next failed attempt locks portal for{" "}
                <span className="text-[#ff5a54]">
                  {failedAttempts === 2 ? "15 minutes" : "30 minutes (max)"}
                </span>
              </div>
            )}

            {/* Login Form */}
            <form onSubmit={handleAdminLogin} className="space-y-5">
              <div className="space-y-2">
                <Label
                  htmlFor="email"
                  className="font-mono text-[11px] tracking-[0.16em] text-neutral-400 uppercase"
                >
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
                  className="h-12 rounded-none border-neutral-800 bg-neutral-900/90 text-white placeholder:text-neutral-600 focus-visible:border-[#E10600] focus-visible:ring-0 disabled:cursor-not-allowed disabled:opacity-45"
                />
              </div>

              <div className="space-y-2">
                <Label
                  htmlFor="password"
                  className="font-mono text-[11px] tracking-[0.16em] text-neutral-400 uppercase"
                >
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
                  className="h-12 rounded-none border-neutral-800 bg-neutral-900/90 text-white placeholder:text-neutral-600 focus-visible:border-[#E10600] focus-visible:ring-0 disabled:cursor-not-allowed disabled:opacity-45"
                />
              </div>

              <Button
                type="submit"
                disabled={isLoading || isLocked}
                className={`group relative h-12 w-full rounded-none font-semibold tracking-wide transition-colors ${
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
                    Restricted ({formattedCountdown})
                  </>
                ) : (
                  <>
                    <Lock className="mr-2 h-4 w-4" />
                    Sign In to Admin
                  </>
                )}
              </Button>
            </form>

            {/* Security Notice */}
            <div className="mt-7 border-t border-neutral-900 pt-5">
              <p className="text-center text-[11px] leading-relaxed text-neutral-500">
                This is a restricted area. All login attempts are monitored.
                Unauthorized access is prohibited.
              </p>
            </div>

            {/* Back to Store Link */}
            <div className="mt-5 text-center">
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 font-mono text-xs tracking-wider text-neutral-400 transition-colors hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Store
              </Link>
            </div>
          </div>

          <p className="mt-6 text-center font-mono text-[11px] tracking-wider text-neutral-600">
            {new Date().getFullYear()} Hikaru Bouken. All rights reserved.
          </p>
        </div>
      </main>

      {/* Bottom Cyber HUD Telemetry Bar */}
      <div
        aria-hidden="true"
        className="pointer-events-none relative z-10 flex items-center justify-between border-t border-neutral-900/90 px-6 py-3 font-mono text-[9px] tracking-[0.25em] text-neutral-600 uppercase sm:px-10"
      >
        <span>35°40&apos;34&quot;N 139°45&apos;00&quot;E // TOKYO-NODE</span>
        <div className="flex items-center gap-1.5">
          <span className="h-1 w-5 bg-[#E10600]/60" />
          <span className="h-1 w-2 bg-neutral-700" />
          <span>HIBI.ARCHIVE</span>
        </div>
      </div>
    </div>
  );
}