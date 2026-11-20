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
} from "lucide-react";
import { createBrowserClient } from "@supabase/ssr";
import { useSearchParams } from "next/navigation";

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

function ForgotPasswordBrandingPanel() {
  return (
    <div className="hidden lg:flex lg:w-1/2 bg-neutral-50 flex-col justify-between p-12 relative overflow-hidden">
      {/* Decorative Japanese Text */}
      <span
        className="absolute -left-10 bottom-20 text-[250px] font-heading font-bold text-neutral-100 leading-none select-none pointer-events-none"
        aria-hidden="true"
      >
        復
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
          Recover Your Account
          <br />
          <span className="text-neutral-400">アカウント復旧</span>
        </h1>
        <p className="text-neutral-600 max-w-md">
          Forgot your password? Enter the email address associated with your
          account. We will send you a secure link to reset your password.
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

function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [submittedEmail, setSubmittedEmail] = useState("");
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const searchParams = useSearchParams();

  const isFromSettings =
    searchParams.get("returnTo") === "/account/settings";

  const backHref = isFromSettings
    ? "/account/settings"
    : "/auth/login";

  const backLabel = isFromSettings
    ? "Back to Settings"
    : "Back to Login";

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
      const redirectTo = `${origin}/auth/callback?next=/auth/reset-password`;

      const { error } = await supabase.auth.resetPasswordForEmail(
        normalizedEmail,
        { redirectTo }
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
          : "Password reset instructions sent."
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
    <div className="min-h-screen flex">
      <ForgotPasswordBrandingPanel />

      {/* Right Panel - Form / Success */}
      <div className="flex-1 flex items-center justify-center p-8 bg-white">
        <div className="w-full max-w-md">
          <MobileBrandLogo />

          <Link href={backHref} className="inline-flex">
            <Button variant="ghost" size="sm" className="gap-2">
              <ArrowLeft className="h-4 w-4" />
              {backLabel}
            </Button>
          </Link>

          {isSubmitted ? (
            <div
              className="space-y-6"
              role="status"
              aria-live="polite"
            >
              <div className="flex h-12 w-12 items-center justify-center bg-neutral-100 border border-neutral-200 text-black">
                <MailCheck className="h-6 w-6 text-[#E10600]" />
              </div>

              <div className="space-y-2">
                <h2 className="font-heading text-2xl font-bold text-black">
                  Check Your Email
                </h2>
                <p className="text-neutral-600 text-sm leading-relaxed">
                  If an account is associated with{" "}
                  <span className="font-medium text-black">
                    {submittedEmail}
                  </span>
                  , password reset instructions have been sent.
                </p>
              </div>

              <div className="bg-neutral-50 border border-neutral-200 p-4 rounded-lg space-y-2">
                <p className="text-xs font-semibold text-black">
                  Didn&apos;t receive the email?
                </p>
                <p className="text-xs text-neutral-600 leading-relaxed">
                  Please check your inbox as well as your spam or junk folder.
                  For your privacy, we do not disclose whether an email address
                  is registered.
                </p>
              </div>

              <div className="space-y-3">
                <Button
                  type="button"
                  onClick={handleResend}
                  disabled={isLoading || cooldown > 0}
                  variant="outline"
                  className="w-full h-11 border-neutral-300"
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
                    className="w-full h-11 bg-black text-white hover:bg-neutral-800"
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
                  Forgot Password
                </h2>
                <p className="text-neutral-500 mt-1">
                  Enter your registered email address to receive a password reset
                  link.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-6" noValidate>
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
                    className="h-11 bg-neutral-50 border-neutral-200 focus:bg-white"
                  />
                </div>

                <Button
                  type="submit"
                  className="w-full h-11 bg-black text-white hover:bg-neutral-800"
                  disabled={isLoading}
                >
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

              <div className="mt-8 text-center">
                {isFromSettings ? (
                  <p className="text-sm text-neutral-500">
                    You’re already signed in.{" "}
                    <Link
                      href="/account/settings"
                      className="text-[#E10600] font-medium hover:underline"
                    >
                      Return to Settings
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
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-neutral-400" />
        </div>
      }
    >
      <ForgotPasswordForm />
    </Suspense>
  );
}