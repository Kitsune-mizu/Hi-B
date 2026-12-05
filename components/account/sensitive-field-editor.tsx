"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { KeyRound, LockKeyhole, Pencil, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { maskEmail, maskPhone } from "@/lib/account/mask-contact";
import {
  getSensitiveEditLockoutState,
  updateSensitiveProfileField,
  verifySensitiveEditPassword,
  verifySensitivePhoneChange,
} from "@/app/actions/profile-settings";

type SensitiveField = "email" | "phone";
type Stage = "view" | "password" | "edit" | "verify-phone";

interface SensitiveFieldEditorProps {
  field: SensitiveField;
  label: string;
  value: string;
}

function remainingTime(expiresAt: string | null, now: number) {
  if (!expiresAt || now <= 0) return "…";
  const remaining = Math.max(0, Date.parse(expiresAt) - now);
  const totalSeconds = Math.ceil(remaining / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return String(minutes).padStart(2, "0") + ":" + String(seconds).padStart(2, "0");
}

export function SensitiveFieldEditor({
  field,
  label,
  value,
}: SensitiveFieldEditorProps) {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>("view");
  const [currentValue, setCurrentValue] = useState(value);
  const [nextValue, setNextValue] = useState("");
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [lockedUntil, setLockedUntil] = useState<string | null>(null);
  const [attemptsRemaining, setAttemptsRemaining] = useState(3);
  const [clock, setClock] = useState(0);
  const [gateUnavailable, setGateUnavailable] = useState(false);
  const [gateLoading, setGateLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const refreshLockout = () => {
      void getSensitiveEditLockoutState()
        .then((state) => {
          if (!active) return;
          setGateUnavailable(Boolean(state.unavailable));
          setLockedUntil(state.lockedUntil);
          setAttemptsRemaining(Math.max(0, 3 - state.failedAttempts));
          setGateLoading(false);
        })
        .catch(() => {
          if (!active) return;
          setGateUnavailable(true);
          setGateLoading(false);
        });
    };

    const initialRefresh = window.setTimeout(refreshLockout, 0);
    window.addEventListener("profile:sensitive-lockout-updated", refreshLockout);

    return () => {
      active = false;
      window.clearTimeout(initialRefresh);
      window.removeEventListener("profile:sensitive-lockout-updated", refreshLockout);
    };
  }, []);

  useEffect(() => {
    let interval: number | undefined;
    const initialTick = window.setTimeout(() => {
      setClock(Date.now());
      interval = window.setInterval(() => setClock(Date.now()), 1000);
    }, 0);

    return () => {
      window.clearTimeout(initialTick);
      if (interval !== undefined) window.clearInterval(interval);
    };
  }, []);

  const isLocked = Boolean(lockedUntil && Date.parse(lockedUntil) > clock);
  const countdown = isLocked ? remainingTime(lockedUntil, clock) : "";
  const visibleAttemptsRemaining =
    lockedUntil && !isLocked ? 3 : attemptsRemaining;

  const maskedCurrentValue = currentValue
    ? field === "email"
      ? maskEmail(currentValue)
      : maskPhone(currentValue)
    : "Not set";

  const resetEditor = () => {
    setStage("view");
    setPassword("");
    setNextValue("");
    setOtp("");
  };

  const handleVerify = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);

    try {
      const result = await verifySensitiveEditPassword(password, field);
      setPassword("");

      if (!result.success) {
        if (result.lockedUntil) {
          setLockedUntil(result.lockedUntil);
          setAttemptsRemaining(0);
        } else if (result.attemptsRemaining !== undefined) {
          setAttemptsRemaining(result.attemptsRemaining);
        }

        window.dispatchEvent(new Event("profile:sensitive-lockout-updated"));
        toast.error(result.error || "Password could not be verified.");
        return;
      }

      window.dispatchEvent(new Event("profile:sensitive-lockout-updated"));
      setStage("edit");
      setNextValue("");
      toast.success("Password confirmed. You can now edit this field.");
    } catch {
      toast.error("Password verification is temporarily unavailable.");
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyPhone = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (field !== "phone" || busy) return;
    setBusy(true);

    try {
      const result = await verifySensitivePhoneChange(nextValue, otp);
      if (!result.success) {
        toast.error(result.error || "Phone verification failed.");
        return;
      }

      setCurrentValue(nextValue.trim());
      resetEditor();
      router.refresh();
      toast.success("Phone number verified and updated.");
    } catch {
      toast.error("Could not verify this phone number.");
    } finally {
      setBusy(false);
    }
  };

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);

    try {
      const result = await updateSensitiveProfileField(field, nextValue);
      if (result.error) {
        toast.error(result.error);
        return;
      }

      if (result.pendingVerification && field === "email") {
        resetEditor();
        toast.success("A confirmation link was sent to the new email address. Your current email stays active until verification is complete.");
        return;
      }

      if (result.pendingVerification && field === "phone") {
        setOtp("");
        setStage("verify-phone");
        toast.success("A six-digit verification code was sent to your new phone number.");
        return;
      }

      setCurrentValue(nextValue.trim());
      resetEditor();
      router.refresh();
      toast.success(label + " updated successfully.");
    } catch {
      toast.error("Could not update " + label.toLowerCase() + ".");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="relative overflow-hidden rounded-2xl border border-slate-200/60 bg-white p-5 shadow-sm">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-6 top-0 h-[2px] w-10 select-none bg-red-600"
      />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
            {label}
          </p>
          <p className="mt-1 break-all font-mono text-sm font-bold text-slate-950">
            {maskedCurrentValue}
          </p>
        </div>

        {stage === "view" && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setNextValue("");
              setStage("password");
            }}
            disabled={isLocked || gateUnavailable || gateLoading}
            className="h-10 w-full shrink-0 rounded-full border-slate-200 bg-white px-4 text-xs font-bold uppercase tracking-wider text-slate-800 shadow-2xs hover:border-slate-300 hover:bg-slate-100 hover:text-slate-950 sm:h-9 sm:w-auto"
          >
            <Pencil className="mr-1.5 h-3.5 w-3.5 text-slate-500" />
            Edit {field === "phone" ? "Phone Number" : "Email"}
          </Button>
        )}

        {isLocked && (
          <div className="flex w-full items-center gap-2 rounded-full border border-red-200/80 bg-red-50 px-3.5 py-2 font-mono text-[11px] font-bold uppercase tracking-wider text-red-700 sm:w-auto">
            <LockKeyhole className="h-3.5 w-3.5 shrink-0" />
            Locked for {countdown}
          </div>
        )}
      </div>

      {gateLoading && (
        <p className="mt-3 font-mono text-[10px] uppercase tracking-wider text-slate-400">
          Checking account security status…
        </p>
      )}

      {gateUnavailable && !isLocked && !gateLoading && (
        <p className="mt-3 text-xs text-amber-700">
          Security verification is currently unavailable. Editing is disabled until the security service is available.
        </p>
      )}

      {stage === "password" && !isLocked && (
        <form onSubmit={handleVerify} className="mt-4 space-y-3 border-t border-slate-100 pt-4">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-900">
            <KeyRound className="h-3.5 w-3.5 text-red-600" />
            Confirm Password
          </div>
          <div className="space-y-2">
            <Label
              htmlFor={field + "-confirm-password"}
              className="text-[11px] font-bold uppercase tracking-wider text-slate-600"
            >
              Current Password
            </Label>
            <Input
              id={field + "-confirm-password"}
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
              className="h-11 rounded-xl border-slate-200 focus-visible:ring-slate-950"
            />
          </div>
          <p className="text-xs text-slate-500">
            {visibleAttemptsRemaining} password attempt{visibleAttemptsRemaining === 1 ? "" : "s"} remaining before a 30-minute lock.
          </p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={resetEditor}
              disabled={busy}
              className="h-10 w-full rounded-full border-slate-200 bg-white px-4 text-xs font-bold uppercase tracking-wider text-slate-700 hover:border-slate-300 hover:bg-slate-100 hover:text-slate-950 sm:h-9 sm:w-auto"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={busy || !password}
              className="h-10 w-full rounded-full bg-slate-950 px-5 text-xs font-bold uppercase tracking-wider text-white hover:bg-slate-800 hover:text-white sm:h-9 sm:w-auto"
            >
              {busy ? "Checking..." : "Confirm Password"}
            </Button>
          </div>
        </form>
      )}

      {stage === "edit" && (
        <form onSubmit={handleSave} className="mt-4 space-y-3 border-t border-slate-100 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-900">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              Password confirmed
            </div>
            {currentValue && (
              <span className="font-mono text-[11px] text-slate-500">
                Current: {maskedCurrentValue}
              </span>
            )}
          </div>
          <div className="space-y-2">
            <Label
              htmlFor={field + "-new-value"}
              className="text-[11px] font-bold uppercase tracking-wider text-slate-600"
            >
              New {field === "phone" ? "Phone Number" : "Email Address"}
            </Label>
            <Input
              id={field + "-new-value"}
              type={field === "email" ? "email" : "tel"}
              inputMode={field === "phone" ? "tel" : undefined}
              autoComplete={field === "email" ? "email" : "tel"}
              value={nextValue}
              placeholder={
                currentValue
                  ? maskedCurrentValue
                  : field === "phone"
                    ? "+628*******890"
                    : "u***r@example.com"
              }
              onChange={(event) => setNextValue(event.target.value)}
              maxLength={field === "email" ? 254 : 25}
              required
              className="h-11 rounded-xl border-slate-200 font-mono focus-visible:ring-slate-950"
            />
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={resetEditor}
              disabled={busy}
              className="h-10 w-full rounded-full border-slate-200 bg-white px-4 text-xs font-bold uppercase tracking-wider text-slate-700 hover:border-slate-300 hover:bg-slate-100 hover:text-slate-950 sm:h-9 sm:w-auto"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={busy || !nextValue.trim() || nextValue.trim() === currentValue}
              className="h-10 w-full rounded-full bg-slate-950 px-5 text-xs font-bold uppercase tracking-wider text-white hover:bg-slate-800 hover:text-white sm:h-9 sm:w-auto"
            >
              {busy ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </form>
      )}

      {stage === "verify-phone" && field === "phone" && (
        <form onSubmit={handleVerifyPhone} className="mt-4 space-y-3 border-t border-slate-100 pt-4">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-900">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            Verify New Phone Number
          </div>
          <p className="text-xs leading-relaxed text-slate-500">
            Enter the six-digit code sent by SMS to {nextValue}. Your account phone number will not change until this code is verified.
          </p>
          <div className="space-y-2">
            <Label htmlFor="phone-change-otp" className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
              SMS Verification Code
            </Label>
            <Input
              id="phone-change-otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={otp}
              onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))}
              maxLength={6}
              required
              className="h-11 rounded-xl border-slate-200 font-mono tracking-[0.35em] focus-visible:ring-slate-950"
            />
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={resetEditor}
              disabled={busy}
              className="h-10 w-full rounded-full border-slate-200 bg-white px-4 text-xs font-bold uppercase tracking-wider text-slate-700 hover:border-slate-300 hover:bg-slate-100 hover:text-slate-950 sm:h-9 sm:w-auto"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={busy || otp.length !== 6}
              className="h-10 w-full rounded-full bg-slate-950 px-5 text-xs font-bold uppercase tracking-wider text-white hover:bg-slate-800 hover:text-white sm:h-9 sm:w-auto"
            >
              {busy ? "Verifying..." : "Verify Phone"}
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}