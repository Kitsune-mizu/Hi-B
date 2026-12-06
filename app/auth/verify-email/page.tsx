"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Loader2,
  CheckCircle2,
  XCircle,
  Clock,
  MailCheck,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { checkVerificationStatus } from "@/app/actions/auth-actions";
import { AnimatePresence, m } from "motion/react";
import { AuthCyberShell } from "@/components/auth/auth-cyber-shell";
import { getSafeRedirectPath } from "@/lib/helpers/auth-redirect";

function VerifyEmailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const success = searchParams.get("success") === "true";
  const error = searchParams.get("error");
  const errorDescription = searchParams.get("error_description");
  const email = searchParams.get("email");
  const requestedReturnTo = getSafeRedirectPath(
    searchParams.get("redirectTo"),
    "/",
  );
  const loginHref =
    requestedReturnTo === "/"
      ? "/auth/login?verified=true"
      : `/auth/login?verified=true&redirect=${encodeURIComponent(requestedReturnTo)}`;

  type VerificationStatus =
    | "pending"
    | "success"
    | "failed"
    | "expired"
    | "loading";

  const initialStatus: VerificationStatus = success
    ? "success"
    : error === "expired"
      ? "expired"
      : error
        ? "failed"
        : email
          ? "pending"
          : "loading";

  const initialMessage = success
    ? "Email successfully verified! Redirecting to login..."
    : error === "expired"
      ? errorDescription ||
        "Verification link has expired. Please sign up again."
      : error
        ? errorDescription || "Email verification failed. Please try again."
        : email
          ? `Waiting for email verification for ${email}. Open the link in your email.`
          : "";

  const [status, setStatus] = useState<VerificationStatus>(initialStatus);
  const [message, setMessage] = useState(initialMessage);
  const [timeRemaining, setTimeRemaining] = useState(300);
  const [navigatingTo, setNavigatingTo] = useState<string | null>(null);
  const [isResending, setIsResending] = useState(false);

  useEffect(() => {
    if (status !== "success") return;

    const timeout = window.setTimeout(() => {
      router.push(loginHref);
    }, 2000);

    return () => window.clearTimeout(timeout);
  }, [status, router, loginHref]);

  useEffect(() => {
    if (status !== "pending" || !email) {
      return;
    }

    const pollInterval = setInterval(async () => {
      try {
        const result = await checkVerificationStatus(email);

        if (result.verified) {
          setStatus("success");
          setMessage("Email successfully verified! Redirecting to login...");
          clearInterval(pollInterval);

          setTimeout(() => {
            router.push(loginHref);
          }, 1500);
        }
      } catch (err) {
        console.error("[VERIFY-PAGE] Polling error", err);
      }
    }, 3000);

    return () => {
      clearInterval(pollInterval);
    };
  }, [status, email, router, loginHref]);

  useEffect(() => {
    if (status !== "pending") return;

    const timer = setInterval(() => {
      setTimeRemaining((prev) => {
        if (prev <= 0) {
          setStatus("expired");
          setMessage("Verification time has run out. Please sign up again.");
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [status]);

  const handleResendEmail = async () => {
    if (!email) {
      toast.error("Email not found");
      return;
    }

    setIsResending(true);

    try {
      const response = await fetch("/api/auth/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, returnTo: requestedReturnTo }),
      });

      if (response.ok) {
        toast.success("Verification email has been resent");
        setTimeRemaining(300);
      } else {
        toast.error("Failed to resend email");
      }
    } catch (err) {
      console.error("[VERIFY-PAGE] Resend error:", err);
      toast.error("An error occurred");
    } finally {
      setIsResending(false);
    }
  };

  const handleBackToLogin = () => {
    setNavigatingTo("/auth/login");
    router.push(
      requestedReturnTo === "/"
        ? "/auth/login"
        : `/auth/login?redirect=${encodeURIComponent(requestedReturnTo)}`,
    );
  };

  const handleSignUpAgain = () => {
    setNavigatingTo("/auth/sign-up");
    const signupHref =
      requestedReturnTo === "/"
        ? "/auth/sign-up"
        : `/auth/sign-up?redirectTo=${encodeURIComponent(requestedReturnTo)}`;
    router.push(signupHref);
  };

  const formattedRemaining = `${Math.floor(timeRemaining / 60)}:${String(
    timeRemaining % 60,
  ).padStart(2, "0")}`;

  return (
    <AuthCyberShell
      kanji="証"
      nodeCode={status === "pending" ? formattedRemaining : "06"}
      nodeLabel={
        status === "pending"
          ? "VERIFY.ACTIVE // 証 5-MIN WINDOW"
          : "SECTOR.06 // 証 VERIFY-NODE"
      }
      portalSubtitle="EMAIL VERIFICATION"
      sectorTag="AUTH-06"
      badgeText="Identity Confirmation"
      badgeIcon={<MailCheck className="h-3.5 w-3.5 text-[#E10600]" />}
      title="Email Verification"
      japaneseSubtitle="メール認証"
      description="Verify your email address to complete your account registration and start shopping."
      mobileSubtitle="Email Verification"
    >
      <AnimatePresence mode="wait">
        <m.div
          key={status}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-5"
        >
          <div className="flex items-center justify-between border-b border-neutral-200 pb-2 font-mono text-[10px] tracking-[0.22em] text-neutral-500 uppercase">
            <span>VERIFY.GATE // {status.toUpperCase()}</span>
            <span className="flex items-center gap-1.5 text-[#E10600]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#E10600]" />
              {status === "pending" ? formattedRemaining : "STATUS"}
            </span>
          </div>

          {/* Status Header */}
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-neutral-50 border border-neutral-200">
              {status === "loading" && (
                <Loader2 className="h-6 w-6 text-neutral-700 animate-spin" />
              )}
              {status === "success" && (
                <CheckCircle2 className="h-6 w-6 text-emerald-600" />
              )}
              {status === "failed" && (
                <XCircle className="h-6 w-6 text-[#E10600]" />
              )}
              {status === "expired" && (
                <Clock className="h-6 w-6 text-[#E10600]" />
              )}
              {status === "pending" && (
                <Clock className="h-6 w-6 text-[#E10600] animate-pulse" />
              )}
            </div>

            <div>
              <h2 className="font-heading text-2xl font-bold text-black">
                {status === "loading" && "Loading..."}
                {status === "success" && "Email Verified!"}
                {status === "failed" && "Verification Failed"}
                {status === "expired" && "Verification Expired"}
                {status === "pending" && "Waiting for Verification"}
              </h2>
              <p className="font-mono text-[10px] tracking-wider text-neutral-500 uppercase">
                {status === "pending"
                  ? "Auto-checking every 3 seconds"
                  : "Hikaru Bouken Auth"}
              </p>
            </div>
          </div>

          {message && (
            <p className="text-sm text-neutral-600 leading-relaxed">{message}</p>
          )}

          {/* Timer box for pending state */}
          {status === "pending" && (
            <div className="rounded-lg bg-neutral-50 border border-neutral-200 p-3.5 flex items-center justify-between">
              <div>
                <p className="font-mono text-[10px] tracking-wider text-neutral-500 uppercase">
                  Time Remaining
                </p>
                <p className="text-xs text-neutral-600 mt-0.5">
                  Link valid for 5 minutes
                </p>
              </div>
              <span className="font-mono text-lg font-bold text-[#E10600] tabular-nums">
                {formattedRemaining}
              </span>
            </div>
          )}

          {/* Actions */}
          <div className="space-y-2.5">
            {status === "pending" && (
              <>
                {email && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isResending}
                    onClick={handleResendEmail}
                    className="w-full h-11 rounded-full border-neutral-300 text-black hover:bg-neutral-50"
                  >
                    {isResending ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Resending...
                      </>
                    ) : (
                      <>
                        <RefreshCw className="mr-2 h-4 w-4" />
                        Resend Verification Email
                      </>
                    )}
                  </Button>
                )}
                <Button
                  variant="ghost"
                  className="w-full h-10 rounded-full text-neutral-600 hover:text-black"
                  onClick={handleBackToLogin}
                >
                  {navigatingTo === "/auth/login" ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      <span>Redirecting...</span>
                    </>
                  ) : (
                    "Back to Login"
                  )}
                </Button>
              </>
            )}

            {status === "success" && (
              <Link href={loginHref} className="block">
                <Button className="group relative overflow-hidden w-full h-11 rounded-full bg-black text-white font-semibold hover:bg-neutral-800">
                  <span className="absolute bottom-0 left-0 h-[3px] w-0 bg-[#E10600] transition-all duration-300 group-hover:w-full" />
                  Continue to Login
                </Button>
              </Link>
            )}

            {status === "failed" && (
              <Button
                className="group relative overflow-hidden w-full h-11 rounded-full bg-black text-white font-semibold hover:bg-neutral-800"
                onClick={handleBackToLogin}
              >
                <span className="absolute bottom-0 left-0 h-[3px] w-0 bg-[#E10600] transition-all duration-300 group-hover:w-full" />
                {navigatingTo === "/auth/login" ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    <span>Redirecting...</span>
                  </>
                ) : (
                  "Back to Login"
                )}
              </Button>
            )}

            {status === "expired" && (
              <>
                <Button
                  className="group relative overflow-hidden w-full h-11 rounded-full bg-black text-white font-semibold hover:bg-neutral-800"
                  onClick={handleSignUpAgain}
                >
                  <span className="absolute bottom-0 left-0 h-[3px] w-0 bg-[#E10600] transition-all duration-300 group-hover:w-full" />
                  {navigatingTo === "/auth/sign-up" ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      <span>Redirecting...</span>
                    </>
                  ) : (
                    "Sign Up Again"
                  )}
                </Button>
                <Button
                  variant="outline"
                  className="w-full h-10 rounded-full border-neutral-300 text-black hover:bg-neutral-50"
                  onClick={handleBackToLogin}
                >
                  {navigatingTo === "/auth/login" ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      <span>Redirecting...</span>
                    </>
                  ) : (
                    "Back to Login"
                  )}
                </Button>
              </>
            )}

            {status === "loading" && (
              <Button disabled className="w-full h-11 rounded-full">
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Loading...
              </Button>
            )}
          </div>

          {/* Help text */}
          <div className="pt-3.5 border-t border-neutral-200">
            <p className="text-xs text-neutral-500 leading-relaxed">
              {status === "pending" &&
                "Open the verification link from the email we sent. After verification, you will be automatically redirected to the login page."}
              {status === "expired" &&
                "The verification link has expired (more than 5 minutes). Please create a new account to get a new verification link."}
              {status === "success" &&
                "Thank you for verifying your email. You can now log in to your account."}
              {status === "failed" &&
                "Please check the error message above and try again or request a new verification link."}
            </p>
          </div>
        </m.div>
      </AnimatePresence>
    </AuthCyberShell>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="h-dvh w-full flex items-center justify-center bg-white">
          <Loader2 className="w-8 h-8 animate-spin text-neutral-400" />
        </div>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}