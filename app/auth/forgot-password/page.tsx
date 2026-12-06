"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import {
  Loader2,
  ArrowLeft,
  MailCheck,
  RefreshCw,
  KeyRound,
} from "lucide-react";
import { createBrowserClient } from "@supabase/ssr";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, m } from "motion/react";
import { AuthCyberShell } from "@/components/auth/auth-cyber-shell";
import { getSafeRedirectPath } from "@/lib/helpers/auth-redirect";

const RESEND_COOLDOWN_SECONDS = 60;

function getSupabaseBrowserClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error("Missing Supabase public environment variables");
  }

  return createBrowserClient(supabaseUrl, supabaseAnonKey);
}

function isValidEmailFormat(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [submittedEmail, setSubmittedEmail] = useState("");
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const searchParams = useSearchParams();

  const requestedReturnTo = getSafeRedirectPath(
    searchParams.get("returnTo"),
    "/auth/login",
  );
  const returnTo = requestedReturnTo.startsWith("/auth/")
    ? "/auth/login"
    : requestedReturnTo;
  const isFromSettings = returnTo.startsWith("/account");

  const backHref = returnTo;
  const backLabel = isFromSettings
    ? "Back to Account"
    : returnTo === "/auth/login"
      ? "Back to Login"
      : "Back to Previous Page";

  useEffect(() => {
    if (cooldown <= 0) return;

    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [cooldown]);

  const sendResetEmail = async (targetEmail: string, isResend = false) => {
    const normalizedEmail = targetEmail.trim().toLowerCase();

    if (!normalizedEmail) {
      toast.error("Please enter your registered email address");
      return;
    }

    if (!isValidEmailFormat(normalizedEmail)) {
      toast.error("Please enter a valid email address");
      return;
    }

    if (isLoading) return;

    setIsLoading(true);

    try {
      const supabase = getSupabaseBrowserClient();
      const origin =
        typeof window !== "undefined" ? window.location.origin : "";
      const callbackUrl = new URL("/auth/callback", origin);
      callbackUrl.searchParams.set("next", "/auth/reset-password");
      callbackUrl.searchParams.set("returnTo", returnTo);

      const { error } = await supabase.auth.resetPasswordForEmail(
        normalizedEmail,
        { redirectTo: callbackUrl.toString() },
      );

      if (error) {
        console.error("[forgotPassword] Supabase error:", error.message);
        toast.error("Unable to process your request right now. Please try again.");
        return;
      }

      setSubmittedEmail(normalizedEmail);
      setIsSubmitted(true);
      setCooldown(RESEND_COOLDOWN_SECONDS);

      toast.success(
        isResend
          ? "Reset instructions sent again if the account exists."
          : "Password reset instructions sent.",
      );
    } catch (error) {
      console.error("[forgotPassword] Unexpected error:", error);
      toast.error("An unexpected error occurred. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    await sendResetEmail(email, false);
  };

  const handleResend = async () => {
    if (cooldown > 0 || isLoading) return;
    await sendResetEmail(submittedEmail || email, true);
  };

  return (
    <AuthCyberShell
      kanji="復"
      nodeCode="03"
      nodeLabel="SECTOR.03 // 復 RECOVERY-NODE"
      portalSubtitle="ACCOUNT RECOVERY"
      sectorTag="AUTH-03"
      badgeText="Credential Recovery"
      badgeIcon={<KeyRound className="h-3.5 w-3.5 text-[#E10600]" />}
      title="Recover Your Account"
      japaneseSubtitle="アカウント復旧"
      description="Forgot your password? Enter the email address associated with your account. We will send you a secure link to reset your password."
      mobileSubtitle="Account Recovery"
    >
      <div className="mb-5">
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 font-mono text-xs tracking-wider text-neutral-500 transition-colors hover:text-black"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {backLabel}
        </Link>
      </div>

      <AnimatePresence mode="wait">
        {isSubmitted ? (
          <m.div
            key="submitted"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-5"
            role="status"
            aria-live="polite"
          >
            <div className="mb-2 flex items-center justify-between border-b border-neutral-200 pb-2 font-mono text-[10px] tracking-[0.22em] text-neutral-500 uppercase">
              <span>RECOVERY.DISPATCH // SENT</span>
              <span className="flex items-center gap-1.5 text-[#E10600]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#E10600]" />
                TRANSMITTED
              </span>
            </div>

            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-neutral-50 border border-neutral-200 text-black">
                <MailCheck className="h-5 w-5 text-[#E10600]" />
              </div>
              <div>
                <h2 className="font-heading text-2xl font-bold text-black">
                  Check Your Email
                </h2>
                <p className="text-xs text-neutral-500">
                  Recovery link dispatched
                </p>
              </div>
            </div>

            <p className="text-neutral-600 text-sm leading-relaxed">
              If an account is associated with{" "}
              <span className="font-semibold text-black">{submittedEmail}</span>,
              password reset instructions have been sent.
            </p>

            <div className="rounded-lg bg-neutral-50 border border-neutral-200 p-3.5 space-y-1.5">
              <p className="font-mono text-[11px] font-semibold text-black uppercase tracking-wider">
                Didn&apos;t receive the email?
              </p>
              <p className="text-xs text-neutral-600 leading-relaxed">
                Please check your inbox as well as your spam or junk folder. For
                your privacy, we do not disclose whether an email address is
                registered.
              </p>
            </div>

            <div className="space-y-2.5">
              <Button
                type="button"
                onClick={handleResend}
                disabled={isLoading || cooldown > 0}
                variant="outline"
                className="w-full h-11 rounded-full border-neutral-300 text-black hover:bg-neutral-50"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Sending Reset Link...
                  </>
                ) : cooldown > 0 ? (
                  <>
                    <RefreshCw className="mr-2 h-4 w-4" />
                    Resend Link in {cooldown}s
                  </>
                ) : (
                  <>
                    <RefreshCw className="mr-2 h-4 w-4" />
                    Resend Reset Link
                  </>
                )}
              </Button>

              <Link href="/auth/login" className="block">
                <Button
                  type="button"
                  className="group relative overflow-hidden w-full h-11 rounded-full bg-black text-white font-semibold hover:bg-neutral-800"
                >
                  <span className="absolute bottom-0 left-0 h-[3px] w-0 bg-[#E10600] transition-all duration-300 group-hover:w-full" />
                  Back to Login
                </Button>
              </Link>
            </div>
          </m.div>
        ) : (
          <m.div
            key="form"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="mb-6">
              <div className="mb-2 flex items-center justify-between border-b border-neutral-200 pb-2 font-mono text-[10px] tracking-[0.22em] text-neutral-500 uppercase">
                <span>AUTH.GATE // RECOVERY</span>
                <span className="flex items-center gap-1.5 text-neutral-600">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#E10600]" />
                  READY
                </span>
              </div>
              <h2 className="font-heading text-2xl font-bold text-black">
                Forgot Password
              </h2>
              <p className="text-sm text-neutral-500 mt-1">
                Enter your registered email address to receive a password reset
                link.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              <div className="space-y-2">
                <Label
                  htmlFor="email"
                  className="text-sm font-medium text-black"
                >
                  Email Address
                </Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  aria-required="true"
                  placeholder="Enter your registered email address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={isLoading}
                  className="h-11 rounded-[8px] bg-neutral-50/90 border-neutral-200 text-black placeholder:text-neutral-400 focus-visible:border-[#E10600] focus-visible:bg-white focus-visible:ring-0"
                />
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
                    Sending Reset Link...
                  </>
                ) : (
                  "Send Reset Link"
                )}
              </Button>
            </form>

            <div className="mt-6 border-t border-neutral-200 pt-4 text-center">
              {isFromSettings ? (
                <p className="text-sm text-neutral-500">
                  You&apos;re already signed in.{" "}
                  <Link
                    href={returnTo}
                    className="text-[#E10600] font-medium hover:underline"
                  >
                    Return to Account
                  </Link>
                </p>
              ) : (
                <p className="text-sm text-neutral-500">
                  Remember your password?{" "}
                  <Link
                    href="/auth/login"
                    className="text-[#E10600] font-medium hover:underline"
                  >
                    Sign In
                  </Link>
                </p>
              )}
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </AuthCyberShell>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="h-dvh w-full flex items-center justify-center bg-white">
          <Loader2 className="h-8 w-8 animate-spin text-neutral-400" />
        </div>
      }
    >
      <ForgotPasswordForm />
    </Suspense>
  );
}