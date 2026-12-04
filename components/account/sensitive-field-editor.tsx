"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { KeyRound, LockKeyhole, Pencil, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  getSensitiveEditLockoutState,
  updateSensitiveProfileField,
  verifySensitiveEditPassword,
} from "@/app/actions/profile-settings";

type SensitiveField = "email" | "phone";
type Stage = "view" | "password" | "edit";

interface SensitiveFieldEditorProps {
  field: SensitiveField;
  label: string;
  value: string;
}

function remainingTime(expiresAt: string | null, now: number) {
  if (!expiresAt) return "";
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
  const [nextValue, setNextValue] = useState(value);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [lockedUntil, setLockedUntil] = useState<string | null>(null);
  const [attemptsRemaining, setAttemptsRemaining] = useState(3);
  const [clock, setClock] = useState(Date.now());
  const [gateUnavailable, setGateUnavailable] = useState(false);

  const loadLockout = useCallback(async () => {
    const state = await getSensitiveEditLockoutState();
    setGateUnavailable(Boolean(state.unavailable));
    setLockedUntil(state.lockedUntil);
    setAttemptsRemaining(Math.max(0, 3 - state.failedAttempts));
  }, []);

  useEffect(() => {
    void loadLockout();

    const handleLockoutUpdate = () => {
      void loadLockout();
    };

    window.addEventListener("profile:sensitive-lockout-updated", handleLockoutUpdate);
    return () => {
      window.removeEventListener("profile:sensitive-lockout-updated", handleLockoutUpdate);
    };
  }, [loadLockout]);

  useEffect(() => {
    const interval = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    setCurrentValue(value);
    if (stage === "view") setNextValue(value);
  }, [value, stage]);

  const isLocked = Boolean(lockedUntil && Date.parse(lockedUntil) > clock);
  const countdown = isLocked ? remainingTime(lockedUntil, clock) : "";

  useEffect(() => {
    if (lockedUntil && !isLocked) {
      setLockedUntil(null);
      setAttemptsRemaining(3);
      setStage("view");
      setPassword("");
      setNextValue(currentValue);
      void loadLockout();
    }
  }, [currentValue, isLocked, loadLockout, lockedUntil]);

  const resetEditor = () => {
    setStage("view");
    setPassword("");
    setNextValue(currentValue);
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
          window.dispatchEvent(new Event("profile:sensitive-lockout-updated"));
        } else if (result.attemptsRemaining !== undefined) {
          setAttemptsRemaining(result.attemptsRemaining);
        }
        toast.error(result.error || "Password could not be verified.");
        return;
      }

      setStage("edit");
      setNextValue(currentValue);
      toast.success("Password confirmed. You can now edit this field.");
    } catch {
      toast.error("Password verification is temporarily unavailable.");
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
    <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
            {label}
          </p>
          <p className="mt-1 break-all text-sm font-semibold text-slate-900">
            {currentValue || "Not set"}
          </p>
        </div>

        {stage === "view" && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setNextValue(currentValue);
              setStage("password");
            }}
            disabled={isLocked || gateUnavailable}
            className="shrink-0 rounded-xl"
          >
            <Pencil className="mr-2 h-3.5 w-3.5" />
            Edit {field === "phone" ? "Phone Number" : "Email"}
          </Button>
        )}

        {isLocked && (
          <div className="flex w-full items-center gap-2 rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 sm:w-auto">
            <LockKeyhole className="h-4 w-4 shrink-0" />
            Locked for {countdown}
          </div>
        )}
      </div>

      {gateUnavailable && !isLocked && (
        <p className="mt-3 text-xs text-amber-700">
          Security verification is currently unavailable. Editing is disabled until the security service is available.
        </p>
      )}

      {stage === "password" && !isLocked && (
        <form onSubmit={handleVerify} className="mt-4 space-y-3 border-t border-slate-100 pt-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
            <KeyRound className="h-4 w-4 text-slate-500" />
            Confirm Password
          </div>
          <div className="space-y-2">
            <Label htmlFor={field + "-confirm-password"}>Current Password</Label>
            <Input
              id={field + "-confirm-password"}
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
              className="h-11 rounded-xl border-slate-200"
            />
          </div>
          <p className="text-xs text-slate-500">
            {attemptsRemaining} password attempt{attemptsRemaining === 1 ? "" : "s"} remaining before a 30-minute lock.
          </p>
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" onClick={resetEditor} disabled={busy} className="rounded-xl">
              Cancel
            </Button>
            <Button type="submit" disabled={busy || !password} className="rounded-xl bg-slate-950 text-white hover:bg-slate-800">
              {busy ? "Checking..." : "Confirm Password"}
            </Button>
          </div>
        </form>
      )}

      {stage === "edit" && (
        <form onSubmit={handleSave} className="mt-4 space-y-3 border-t border-slate-100 pt-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            Password confirmed
          </div>
          <div className="space-y-2">
            <Label htmlFor={field + "-new-value"}>
              New {field === "phone" ? "Phone Number" : "Email Address"}
            </Label>
            <Input
              id={field + "-new-value"}
              type={field === "email" ? "email" : "tel"}
              inputMode={field === "phone" ? "tel" : undefined}
              autoComplete={field === "email" ? "email" : "tel"}
              value={nextValue}
              onChange={(event) => setNextValue(event.target.value)}
              maxLength={field === "email" ? 254 : 25}
              required
              className="h-11 rounded-xl border-slate-200"
            />
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" onClick={resetEditor} disabled={busy} className="rounded-xl">
              Cancel
            </Button>
            <Button type="submit" disabled={busy || !nextValue.trim() || nextValue.trim() === currentValue} className="rounded-xl bg-slate-950 text-white hover:bg-slate-800">
              {busy ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
