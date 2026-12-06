"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import {
  Loader2,
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  Check,
  Circle,
  ShieldCheck,
} from "lucide-react";
import {
  checkPasswordRecoverySession,
  resetPasswordAfterRecovery,
} from "@/app/actions/auth-actions";
import { AnimatePresence, m } from "motion/react";
import { AuthCyberShell } from "@/components/auth/auth-cyber-shell";

type RecoverySessionStatus = "checking" | "ready" | "invalid";

interface PasswordRequirement {
  id: string;
  label: string;
  met: boolean;
}

function ResetPasswordForm() {
  const [sessionStatus, setSessionStatus] =
    useState<RecoverySessionStatus>("checking");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [successLoginHref, setSuccessLoginHref] = useState("/auth/login");
  const [recoveryReturnTo, setRecoveryReturnTo] = useState("/auth/login");
  const shouldReturnToAccount =
    sessionStatus === "ready" &&
    (recoveryReturnTo === "/account" || recoveryReturnTo.startsWith("/account/"));

  const backHref = recoveryReturnTo;
  const backLabel = shouldReturnToAccount
    ? "Back to Account"
    : recoveryReturnTo === "/auth/login"
      ? "Back to Login"
      : "Back to Previous Page";

  useEffect(() => {
    let isMounted = true;

    const verifyRecovery = async () => {
      try {
        const result = await checkPasswordRecoverySession();

        if (isMounted) {
          setRecoveryReturnTo(result.returnTo || "/auth/login");
          setSessionStatus(result.valid ? "ready" : "invalid");
        }
      } catch (error) {
        console.error("[resetPassword] Recovery validation failed:", error);

        if (isMounted) {
          setSessionStatus("invalid");
        }
      }
    };

    void verifyRecovery();

    return () => {
      isMounted = false;
    };
  }, []);

  const requirements: PasswordRequirement[] = useMemo(() => {
    return [
      {
        id: "min-length",
        label: "8+ characters",
        met: newPassword.length >= 8,
      },
      {
        id: "mixed-case",
        label: "Upper & lowercase",
        met: /[a-z]/.test(newPassword) && /[A-Z]/.test(newPassword),
      },
      {
        id: "number-or-symbol",
        label: "Number or symbol",
        met: /[\d\W_]/.test(newPassword),
      },
      {
        id: "passwords-match",
        label: "Passwords match",
        met: confirmPassword.length > 0 && newPassword === confirmPassword,
      },
    ];
  }, [newPassword, confirmPassword]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (sessionStatus !== "ready") {
      toast.error(
        "Invalid or expired recovery session. Please request a new link.",
      );
      setSessionStatus("invalid");
      return;
    }

    if (newPassword.length < 8) {
      toast.error("New password must be at least 8 characters long");
      return;
    }

    if (newPassword !== confirmPassword) {
      toast.error("New passwords do not match");
      return;
    }

    if (isLoading) return;

    setIsLoading(true);

    try {
      const result = await resetPasswordAfterRecovery(newPassword);

      if (!result.success) {
        toast.error(result.error || "Failed to reset password");

        if (
          result.error?.toLowerCase().includes("recovery session") ||
          result.error?.toLowerCase().includes("expired")
        ) {
          setSessionStatus("invalid");
        }

        return;
      }

      setNewPassword("");
      setConfirmPassword("");
      const returnTo = result.returnTo || "/auth/login";
      setSuccessLoginHref(
        returnTo === "/auth/login"
          ? "/auth/login"
          : `/auth/login?redirect=${encodeURIComponent(returnTo)}`,
      );
      setIsSuccess(true);

      toast.success("Password updated successfully!");
    } catch (error) {
      console.error("[resetPassword] Unexpected error:", error);
      toast.error("An unexpected error occurred. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const viewKey =
    sessionStatus === "checking"
      ? "checking"
      : isSuccess
        ? "success"
        : sessionStatus === "invalid"
          ? "invalid"
          : "ready";

  return (
    <AuthCyberShell
      kanji="新"
      nodeCode="04"
      nodeLabel="SECTOR.04 // 新 RESET-NODE"
      portalSubtitle="CREDENTIAL RESET"
      sectorTag="AUTH-04"
      badgeText="Security Reset"
      badgeIcon={<ShieldCheck className="h-3.5 w-3.5 text-[#E10600]" />}
      title="Create a New Password"
      japaneseSubtitle="新しいパスワード"
      description="Create a strong new password to regain access to your Hikaru Bouken account."
      mobileSubtitle="Reset Password"
    >
      <div className="mb-4">
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 font-mono text-xs tracking-wider text-neutral-500 transition-colors hover:text-black"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {backLabel}
        </Link>
      </div>

      <AnimatePresence mode="wait">
        {sessionStatus === "checking" ? (
          <m.div
            key={viewKey}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="py-10 flex flex-col items-center justify-center text-center space-y-3 rounded-lg border border-neutral-200 bg-neutral-50/60"
            role="status"
            aria-live="polite"
          >
            <Loader2 className="h-7 w-7 animate-spin text-[#E10600]" />
            <p className="font-mono text-xs tracking-wider text-neutral-600 uppercase">
              Verifying your recovery session...
            </p>
          </m.div>
        ) : isSuccess ? (
          <m.div
            key={viewKey}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-5"
            role="status"
            aria-live="polite"
          >
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-neutral-50 border border-neutral-200">
                <CheckCircle2 className="h-5 w-5 text-[#E10600]" />
              </div>
              <div>
                <h2 className="font-heading text-2xl font-bold text-black">
                  Password Updated
                </h2>
                <p className="text-xs text-neutral-500">
                  Credentials rotated successfully
                </p>
              </div>
            </div>

            <p className="text-neutral-600 text-sm leading-relaxed">
              Your password has been successfully updated. You can now sign in to
              your Hikaru Bouken account using your new password.
            </p>

            <Link href={successLoginHref} className="block">
              <Button
                type="button"
                className="group relative overflow-hidden w-full h-11 rounded-full bg-black text-white font-semibold hover:bg-neutral-800"
              >
                <span className="absolute bottom-0 left-0 h-[3px] w-0 bg-[#E10600] transition-all duration-300 group-hover:w-full" />
                Back to Login
              </Button>
            </Link>
          </m.div>
        ) : sessionStatus === "invalid" ? (
          <m.div
            key={viewKey}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-5"
            role="alert"
            aria-live="assertive"
          >
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-red-50 border border-[#E10600]/40">
                <AlertTriangle className="h-5 w-5 text-[#E10600]" />
              </div>
              <div>
                <h2 className="font-heading text-2xl font-bold text-black">
                  Invalid or Expired Link
                </h2>
                <p className="font-mono text-[10px] text-[#E10600] uppercase tracking-wider">
                  SESSION // EXPIRED
                </p>
              </div>
            </div>

            <p className="text-neutral-600 text-sm leading-relaxed">
              This password reset link is invalid, has expired, or does not have
              an active recovery session. Please request a new reset link to
              continue.
            </p>

            <div className="space-y-2.5">
              <Link
                href={`/auth/forgot-password?returnTo=${encodeURIComponent(recoveryReturnTo)}`}
                className="block"
              >
                <Button
                  type="button"
                  className="group relative overflow-hidden w-full h-11 rounded-full bg-black text-white font-semibold hover:bg-neutral-800"
                >
                  <span className="absolute bottom-0 left-0 h-[3px] w-0 bg-[#E10600] transition-all duration-300 group-hover:w-full" />
                  Request New Reset Link
                </Button>
              </Link>
              <Link
                href={
                  recoveryReturnTo === "/auth/login"
                    ? "/auth/login"
                    : `/auth/login?redirect=${encodeURIComponent(recoveryReturnTo)}`
                }
                className="block"
              >
                <Button
                  type="button"
                  variant="outline"
                  className="w-full h-11 rounded-full border-neutral-300 text-black hover:bg-neutral-50"
                >
                  Back to Login
                </Button>
              </Link>
            </div>
          </m.div>
        ) : (
          <m.div
            key={viewKey}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="mb-5">
              <div className="mb-2 flex items-center justify-between border-b border-neutral-200 pb-2 font-mono text-[10px] tracking-[0.22em] text-neutral-500 uppercase">
                <span>AUTH.GATE // RESET</span>
                <span className="flex items-center gap-1.5 text-neutral-600">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#E10600]" />
                  VERIFIED
                </span>
              </div>
              <h2 className="font-heading text-2xl font-bold text-black">
                Reset Your Password
              </h2>
              <p className="text-sm text-neutral-500 mt-0.5">
                Choose a new password for your account.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <Label
                  htmlFor="new-password"
                  className="text-xs font-medium text-black"
                >
                  New Password
                </Label>
                <Input
                  id="new-password"
                  name="newPassword"
                  type="password"
                  autoComplete="new-password"
                  required
                  aria-required="true"
                  placeholder="Enter your new password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  disabled={isLoading}
                  className="h-10 rounded-[8px] bg-neutral-50/90 border-neutral-200 text-black placeholder:text-neutral-400 focus-visible:border-[#E10600] focus-visible:bg-white focus-visible:ring-0"
                />
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="confirm-new-password"
                  className="text-xs font-medium text-black"
                >
                  Confirm New Password
                </Label>
                <Input
                  id="confirm-new-password"
                  name="confirmNewPassword"
                  type="password"
                  autoComplete="new-password"
                  required
                  aria-required="true"
                  placeholder="Confirm your new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  disabled={isLoading}
                  className="h-10 rounded-[8px] bg-neutral-50/90 border-neutral-200 text-black placeholder:text-neutral-400 focus-visible:border-[#E10600] focus-visible:bg-white focus-visible:ring-0"
                />
              </div>

              {/* Compact 2-Column Password Requirements */}
              <div
                className="rounded-lg bg-neutral-50 border border-neutral-200 p-3 space-y-2"
                aria-label="Password requirements"
              >
                <h4 className="font-mono text-[10px] font-semibold tracking-wider text-neutral-600 uppercase">
                  Password Requirements
                </h4>
                <ul className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                  {requirements.map((req) => (
                    <li
                      key={req.id}
                      className={`flex items-center gap-1.5 transition-colors duration-200 ${
                        req.met ? "text-black font-medium" : "text-neutral-500"
                      }`}
                    >
                      {req.met ? (
                        <Check className="h-3.5 w-3.5 text-[#E10600] shrink-0" />
                      ) : (
                        <Circle className="h-3 w-3 text-neutral-400 shrink-0" />
                      )}
                      <span className="truncate">{req.label}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Button
                type="submit"
                className="group relative overflow-hidden w-full h-11 rounded-full bg-black text-white font-semibold tracking-wide hover:bg-neutral-800"
                disabled={isLoading}
              >
                <span className="absolute bottom-0 left-0 h-[3px] w-0 bg-[#E10600] transition-all duration-300 group-hover:w-full" />
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Updating Password...
                  </>
                ) : (
                  "Reset Password"
                )}
              </Button>
            </form>

            <div className="mt-5 border-t border-neutral-200 pt-3.5 text-center">
              <p className="text-sm text-neutral-500">
                Remember your password?{" "}
                <Link
                  href="/auth/login"
                  className="text-[#E10600] font-medium hover:underline"
                >
                  Sign In
                </Link>
              </p>
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </AuthCyberShell>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="h-dvh w-full flex items-center justify-center bg-white">
          <Loader2 className="h-8 w-8 animate-spin text-neutral-400" />
        </div>
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
}