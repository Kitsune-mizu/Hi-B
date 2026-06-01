"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Loader2, CheckCircle, XCircle, Clock } from "lucide-react";
import { InlineLoader } from "@/components/ui/loading-states";
import { toast } from "sonner";

function VerifyEmailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  
  const [status, setStatus] = useState<"pending" | "success" | "failed" | "expired" | "loading">("loading");
  const [message, setMessage] = useState("");
  const [timeRemaining, setTimeRemaining] = useState(300); // 5 minutes
  const [navigatingTo, setNavigatingTo] = useState<string | null>(null);
  const [isResending, setIsResending] = useState(false);
  
  // Get params from URL
  const success = searchParams.get("success") === "true";
  const error = searchParams.get("error");
  const errorDescription = searchParams.get("error_description");
  const email = searchParams.get("email");

  // Handle initial state from callback parameters
  useEffect(() => {
    if (success) {
      setStatus("success");
      setMessage("Email successfully verified! Redirecting to login...");
      // Clear localStorage on success
      localStorage.removeItem(`verification_start_${email}`);
      setTimeout(() => {
        router.push("/auth/login?verified=true");
      }, 2000);
    } else if (error === "expired") {
      setStatus("expired");
      setMessage(errorDescription || "Verification link has expired. Please sign up again.");
      // Clear localStorage on expired
      localStorage.removeItem(`verification_start_${email}`);
    } else if (error) {
      setStatus("failed");
      setMessage(errorDescription || "Email verification failed. Please try again.");
      setIsResending(true);
    } else if (email) {
      // User has unverified email - show waiting state
      setIsResending(false);
      setStatus("pending");
      setMessage(`Waiting for email verification for ${email}. Open the link in your email.`);
      
      // Check if we have a stored start time
      const storedStart = localStorage.getItem(`verification_start_${email}`);
      if (storedStart) {
        const startTime = parseInt(storedStart, 10);
        const elapsed = Math.floor((Date.now() - startTime) / 1000);
        const remaining = 300 - elapsed;
        if (remaining > 0) {
          setTimeRemaining(remaining);
        } else {
          setStatus("expired");
          setMessage("Verification time has run out. Please sign up again.");
          localStorage.removeItem(`verification_start_${email}`);
        }
      } else {
        // Store the current time as start time
        localStorage.setItem(`verification_start_${email}`, Date.now().toString());
      }
    }
  }, [success, error, errorDescription, email, router]);

  // Countdown timer
  useEffect(() => {
    if (status !== "pending") return;

    const timer = setInterval(() => {
      setTimeRemaining((prev) => {
        if (prev <= 0) {
          setStatus("expired");
          setMessage("Verification time has run out. Please sign up again.");
          clearInterval(timer);
          // Clear localStorage on expired
          if (email) {
            localStorage.removeItem(`verification_start_${email}`);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [status, email]);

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
        body: JSON.stringify({ email }),
      });

      if (response.ok) {
        toast.success("Verification email has been resent");
        setTimeRemaining(300); // Reset 5 minute timer
        // Reset localStorage start time
        localStorage.setItem(`verification_start_${email}`, Date.now().toString());
      } else {
        toast.error("Failed to resend email");
      }
    } catch (err) {
      console.error("Resend error:", err);
      toast.error("An error occurred");
    } finally {
      setIsResending(false);
    }
  };

  const handleBackToLogin = () => {
    setNavigatingTo("/auth/login");
    router.push("/auth/login");
  };

  const handleSignUpAgain = () => {
    setNavigatingTo("/auth/sign-up");
    router.push("/auth/sign-up");
  };

  return (
    <div className="min-h-screen flex">
      {/* Left Panel - Branding */}
      <div className="hidden lg:flex lg:w-1/2 bg-neutral-50 flex-col justify-between p-12 relative overflow-hidden">
        <span
          className="absolute -left-10 bottom-20 text-[250px] font-heading font-bold text-neutral-100 leading-none select-none pointer-events-none"
          aria-hidden="true"
        >
          確認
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
            Email Verification
            <br />
            <span className="text-neutral-400">メール認証</span>
          </h1>
          <p className="text-neutral-600 max-w-md">
            Verify your email address to complete your account registration and start
            shopping.
          </p>
        </div>
      </div>

      {/* Right Panel - Content */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-6 sm:p-12 bg-white">
        <div className="w-full max-w-md space-y-8">
          {/* Status Icon */}
          <div className="flex justify-center">
            {status === "loading" && (
              <Loader2 className="w-16 h-16 text-blue-500 animate-spin" />
            )}
            {status === "success" && (
              <CheckCircle className="w-16 h-16 text-green-500" />
            )}
            {status === "failed" && (
              <XCircle className="w-16 h-16 text-red-500" />
            )}
            {status === "expired" && (
              <Clock className="w-16 h-16 text-orange-500" />
            )}
            {status === "pending" && (
              <Clock className="w-16 h-16 text-blue-500 animate-pulse" />
            )}
          </div>

          {/* Message */}
          <div className="text-center space-y-2">
            <h2 className="text-2xl font-bold">
              {status === "loading" && "Loading..."}
              {status === "success" && "Email Verified!"}
              {status === "failed" && "Verification Failed"}
              {status === "expired" && "Verification Expired"}
              {status === "pending" && "Waiting for Verification"}
            </h2>
            <p className="text-neutral-600">{message}</p>
          </div>

          {/* Timer for pending state */}
          {status === "pending" && (
            <div className="text-center">
              <p className="text-sm text-neutral-500">
                Time remaining: <span className="font-semibold">{Math.floor(timeRemaining / 60)}:{String(timeRemaining % 60).padStart(2, '0')}</span>
              </p>
            </div>
          )}

          {/* Actions */}
          <div className="space-y-3">
            {status === "pending" && (
              <>
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={handleResendEmail}
                  disabled={isResending}
                >
                  {isResending ? (
                    <>
                      <InlineLoader size="md" />
                      <span>Resending...</span>
                    </>
                  ) : (
                    "Resend Email"
                  )}
                </Button>
                <Button
                  variant="ghost"
                  className="w-full"
                  onClick={handleBackToLogin}
                >
                  {navigatingTo === "/auth/login" ? (
                    <>
                      <InlineLoader size="md" />
                      <span>Redirecting...</span>
                    </>
                  ) : (
                    "Back to Login"
                  )}
                </Button>
              </>
            )}

            {status === "success" && (
              <p className="text-sm text-center text-muted-foreground">
                Redirecting to login...
              </p>
            )}

            {status === "failed" && (
              <>
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={handleResendEmail}
                  disabled={isResending}
                >
                  {isResending ? (
                    <>
                      <InlineLoader size="md" />
                      <span>Resending...</span>
                    </>
                  ) : (
                    "Try Again"
                  )}
                </Button>
                <Button
                  variant="ghost"
                  className="w-full"
                  onClick={handleBackToLogin}
                >
                  {navigatingTo === "/auth/login" ? (
                    <>
                      <InlineLoader size="md" />
                      <span>Redirecting...</span>
                    </>
                  ) : (
                    "Back to Login"
                  )}
                </Button>
              </>
            )}

            {status === "expired" && (
              <>
                <Button
                  className="w-full bg-orange-500 hover:bg-orange-600"
                  onClick={handleSignUpAgain}
                >
                  {navigatingTo === "/auth/sign-up" ? (
                    <>
                      <InlineLoader size="md" />
                      <span>Redirecting...</span>
                    </>
                  ) : (
                    "Sign Up Again"
                  )}
                </Button>
                <Button
                  variant="ghost"
                  className="w-full"
                  onClick={handleBackToLogin}
                >
                  {navigatingTo === "/auth/login" ? (
                    <>
                      <InlineLoader size="md" />
                      <span>Redirecting...</span>
                    </>
                  ) : (
                    "Back to Login"
                  )}
                </Button>
              </>
            )}

            {status === "loading" && (
              <Button disabled className="w-full">
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Loading...
              </Button>
            )}
          </div>

          {/* Help text */}
          <div className="pt-4 border-t border-neutral-200">
            <p className="text-xs text-neutral-500 text-center">
              {status === "pending" && (
                <>
                  Open the verification link from the email we sent. The link is valid for 5 minutes.
                  <br />
                  After verification, you'll be redirected to the login page to sign in.
                </>
              )}
              {status === "expired" && (
                <>
                  The verification link has expired (more than 5 minutes).
                  <br />
                  Please create a new account to get a new verification link.
                </>
              )}
              {status === "success" && (
                <>
                  Thank you for verifying your email.
                  <br />
                  You can now log in to your account.
                </>
              )}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    }>
      <VerifyEmailContent />
    </Suspense>
  );
}