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
} from "lucide-react";
import {
  checkPasswordRecoverySession,
  resetPasswordAfterRecovery,
} from "@/app/actions/auth-actions";

type RecoverySessionStatus = "checking" | "ready" | "invalid";

interface PasswordRequirement {
  id: string;
  label: string;
  met: boolean;
}

function ResetPasswordBrandingPanel() {
  return (
    <div className="hidden lg:flex lg:w-1/2 bg-neutral-50 flex-col justify-between p-12 relative overflow-hidden">
      {/* Decorative Japanese Text */}
      <span
        className="absolute -left-10 bottom-20 text-[250px] font-heading font-bold text-neutral-100 leading-none select-none pointer-events-none"
        aria-hidden="true"
      >
        新
      </span>

      <div>
        <Link href="/" className="flex items-center gap-3">
          <div className="relative flex h-10 w-10 items-center justify-center bg-black">
            <span className="text-xl font-bold text-white font-heading">
              光
            </span>
            <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#E10600]" />
          </div>
          <div className="flex flex-col">
            <span className="font-heading text-lg font-bold tracking-tight text-black leading-none">
              HIKARU BOUKEN
            </span>
            <span className="text-[10px] text-neutral-500 tracking-widest">
              光る冒険
            </span>
          </div>
        </Link>
      </div>

      <div className="space-y-6 relative">
        <h1 className="font-heading text-4xl font-bold leading-tight text-black">
          Create a New Password
          <br />
          <span className="text-neutral-400">新しいパスワード</span>
        </h1>
        <p className="text-neutral-600 max-w-md">
          Create a strong new password to regain access to your Hikaru Bouken
          account.
        </p>
      </div>

      <p className="text-xs text-neutral-400">
        &copy; {new Date().getFullYear()} Hikaru Bouken. All rights reserved.
      </p>
    </div>
  );
}

function MobileBrandLogo() {
  return (
    <div className="lg:hidden mb-10">
      <Link href="/" className="flex items-center gap-3">
        <div className="relative flex h-10 w-10 items-center justify-center bg-black">
          <span className="text-xl font-bold text-white font-heading">
            光
          </span>
          <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#E10600]" />
        </div>
        <div className="flex flex-col">
          <span className="font-heading text-lg font-bold tracking-tight text-black leading-none">
            HIKARU BOUKEN
          </span>
          <span className="text-[10px] text-neutral-500 tracking-widest">
            光る冒険
          </span>
        </div>
      </Link>
    </div>
  );
}

function ResetPasswordForm() {
  const [sessionStatus, setSessionStatus] =
    useState<RecoverySessionStatus>("checking");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const shouldReturnToSettings =
  sessionStatus === "ready" && !isSuccess;

  const backHref = shouldReturnToSettings
    ? "/account/settings"
    : "/auth/login";

  const backLabel = shouldReturnToSettings
    ? "Back to Settings"
    : "Back to Login";

  useEffect(() => {
    let isMounted = true;

    const verifyRecovery = async () => {
      try {
        const result = await checkPasswordRecoverySession();

        if (isMounted) {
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
        label: "At least 8 characters long",
        met: newPassword.length >= 8,
      },
      {
        id: "mixed-case",
        label: "Includes uppercase and lowercase letters",
        met: /[a-z]/.test(newPassword) && /[A-Z]/.test(newPassword),
      },
      {
        id: "number-or-symbol",
        label: "Includes a number or special character",
        met: /[\d\W_]/.test(newPassword),
      },
      {
        id: "passwords-match",
        label: "Confirm password matches new password",
        met:
          confirmPassword.length > 0 && newPassword === confirmPassword,
      },
    ];
  }, [newPassword, confirmPassword]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (sessionStatus !== "ready") {
      toast.error("Invalid or expired recovery session. Please request a new link.");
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
      setIsSuccess(true);

      toast.success("Password updated successfully!");
    } catch (error) {
      console.error("[resetPassword] Unexpected error:", error);
      toast.error("An unexpected error occurred. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex">
      <ResetPasswordBrandingPanel />

      {/* Right Panel */}
      <div className="flex-1 flex items-center justify-center p-8 bg-white">
        <div className="w-full max-w-md">
          <MobileBrandLogo />

          <Link href={backHref} className="inline-flex mb-8">
            <Button variant="ghost" size="sm" className="gap-2">
              <ArrowLeft className="h-4 w-4" />
              {backLabel}
            </Button>
          </Link>

          {sessionStatus === "checking" ? (
            <div
              className="py-12 flex flex-col items-center justify-center text-center space-y-3"
              role="status"
              aria-live="polite"
            >
              <Loader2 className="h-7 w-7 animate-spin text-neutral-500" />
              <p className="text-sm text-neutral-500">
                Verifying your recovery session...
              </p>
            </div>
          ) : isSuccess ? (
            <div className="space-y-6" role="status" aria-live="polite">
              <div className="flex h-12 w-12 items-center justify-center bg-neutral-100 border border-neutral-200">
                <CheckCircle2 className="h-6 w-6 text-black" />
              </div>

              <div className="space-y-2">
                <h2 className="font-heading text-2xl font-bold text-black">
                  Password Updated
                </h2>
                <p className="text-neutral-600 text-sm leading-relaxed">
                  Your password has been successfully updated. You can now sign
                  in to your Hikaru Bouken account using your new password.
                </p>
              </div>

              <Link href="/auth/login" className="block">
                <Button
                  type="button"
                  className="w-full h-11 bg-black text-white hover:bg-neutral-800"
                >
                  Back to Login
                </Button>
              </Link>
            </div>
          ) : sessionStatus === "invalid" ? (
            <div className="space-y-6" role="alert" aria-live="assertive">
              <div className="flex h-12 w-12 items-center justify-center bg-neutral-100 border border-neutral-200">
                <AlertTriangle className="h-6 w-6 text-[#E10600]" />
              </div>

              <div className="space-y-2">
                <h2 className="font-heading text-2xl font-bold text-black">
                  Invalid or Expired Link
                </h2>
                <p className="text-neutral-600 text-sm leading-relaxed">
                  This password reset link is invalid, has expired, or does not
                  have an active recovery session. Please request a new reset
                  link to continue.
                </p>
              </div>

              <div className="space-y-3">
                <Link href="/auth/forgot-password" className="block">
                  <Button
                    type="button"
                    className="w-full h-11 bg-black text-white hover:bg-neutral-800"
                  >
                    Request New Reset Link
                  </Button>
                </Link>
                <Link href="/auth/login" className="block">
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full h-11 border-neutral-300"
                  >
                    Back to Login
                  </Button>
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div className="mb-8">
                <h2 className="font-heading text-2xl font-bold text-black">
                  Reset Your Password
                </h2>
                <p className="text-neutral-500 mt-1">
                  Choose a new password for your account.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-6" noValidate>
                <div className="space-y-2">
                  <Label
                    htmlFor="new-password"
                    className="text-sm font-medium text-black"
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
                    className="h-11 bg-neutral-50 border-neutral-200 focus:bg-white"
                  />
                </div>

                <div className="space-y-2">
                  <Label
                    htmlFor="confirm-new-password"
                    className="text-sm font-medium text-black"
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
                    className="h-11 bg-neutral-50 border-neutral-200 focus:bg-white"
                  />
                </div>

                {/* Password Requirements Indicator */}
                <div
                  className="bg-neutral-50 border border-neutral-200 p-4 rounded-lg space-y-2.5"
                  aria-label="Password requirements"
                >
                  <h4 className="text-sm font-semibold text-black">
                    Password Requirements
                  </h4>
                  <ul className="text-xs space-y-1.5">
                    {requirements.map((req) => (
                      <li
                        key={req.id}
                        className={`flex items-center gap-2 ${
                          req.met ? "text-black font-medium" : "text-neutral-500"
                        }`}
                      >
                        {req.met ? (
                          <Check className="h-3.5 w-3.5 text-[#E10600] shrink-0" />
                        ) : (
                          <Circle className="h-3.5 w-3.5 text-neutral-400 shrink-0" />
                        )}
                        <span>{req.label}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Button
                  type="submit"
                  className="w-full h-11 bg-black text-white hover:bg-neutral-800"
                  disabled={isLoading}
                >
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

              <div className="mt-8 text-center">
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
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-neutral-400" />
        </div>
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
}