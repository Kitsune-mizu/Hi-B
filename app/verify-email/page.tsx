"use client";

import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, XCircle, Loader2, ArrowRight } from "lucide-react";
import { InlineLoader } from "@/components/ui/loading-states";
import { Button } from "@/components/ui/button";
import { confirmEmailByAdmin } from "@/app/actions/auth-actions";

function VerifyEmailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const successParam = searchParams.get("success") === "true";
  const errorParam = searchParams.get("error");
  const errorDescription = searchParams.get("error_description");
  const emailParam = searchParams.get("email") || "";

  const hasVerificationParams = successParam || Boolean(errorParam);

  const initialStatus: "loading" | "success" | "error" =
    successParam ? "success" : errorParam ? "error" : "loading";

  const initialMessage = successParam
    ? "Your email has been successfully verified. You can now access all features."
    : errorParam
      ? errorDescription ||
        "Verification failed. The link may have expired or is invalid."
      : "";

  const [status, setStatus] = useState<"loading" | "success" | "error">(initialStatus);
  const [message, setMessage] = useState(initialMessage);
  const [countdown, setCountdown] = useState(15);
  const [navigatingTo, setNavigatingTo] = useState<string | null>(null);

  // Handle direct access without verification parameters.
  useEffect(() => {
    if (hasVerificationParams) return;

    const timeout = window.setTimeout(() => {
      setStatus("error");
      setMessage("Invalid verification request.");
    }, 2000);

    return () => window.clearTimeout(timeout);
  }, [hasVerificationParams]);

  useEffect(() => {
    if (status === "loading") return;

    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          // Redirect to login on success, signup on error
          router.push(status === "success" ? "/auth/login" : "/auth/sign-up");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [status, router]);

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-neutral-50">
      <div className="w-full max-w-md bg-white p-8 border border-neutral-200 shadow-sm">
        <div className="flex flex-col items-center text-center space-y-6">
          {status === "loading" ? (
            <>
              <Loader2 className="w-16 h-16 text-neutral-300 animate-spin" />
              <h1 className="text-2xl font-heading font-bold">Verifying Email...</h1>
              <p className="text-neutral-500 text-sm">Please wait while we secure your account.</p>
            </>
          ) : status === "success" ? (
            <>
              <div className="w-20 h-20 bg-green-50 rounded-full flex items-center justify-center">
                <CheckCircle2 className="w-12 h-12 text-green-500" />
              </div>
              <div className="space-y-2">
                <h1 className="text-2xl font-heading font-bold text-black">Email Verified Successfully</h1>
                <p className="text-neutral-500">{message}</p>
              </div>
              <Button asChild className="w-full h-12 bg-black hover:bg-neutral-800 text-white font-medium">
                <Link href="/auth/login" onClick={() => setNavigatingTo("/auth/login")} className="flex items-center justify-center gap-2">
                  {navigatingTo === "/auth/login" ? (
                    <>
                      <InlineLoader size="md" />
                      <span>Redirecting...</span>
                    </>
                  ) : (
                    <>
                      Go to Login <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </Link>
              </Button>
            </>
          ) : (
            <>
              <div className="w-20 h-20 bg-red-50 rounded-full flex items-center justify-center">
                <XCircle className="w-12 h-12 text-red-500" />
              </div>
              <div className="space-y-2">
                <h1 className="text-2xl font-heading font-bold text-black">Verification Failed</h1>
                <p className="text-neutral-500">{message}</p>
              </div>
              <Button asChild variant="outline" className="w-full h-12 border-neutral-200 text-black hover:bg-neutral-50">
                <Link href="/auth/sign-up" onClick={() => setNavigatingTo("/auth/sign-up")}> 
                  {navigatingTo === "/auth/sign-up" ? (
                    <>
                      <InlineLoader size="md" />
                      <span>Redirecting...</span>
                    </>
                  ) : (
                    "Sign Up Again"
                  )}
                </Link>
              </Button>

              {/* Offer server-side admin confirmation to recover from PKCE/cross-device verification errors */}
              {status === "error" && emailParam && (
                <div className="mt-4">
                  <Button
                    className="w-full h-12 bg-[#E10600] text-white"
                    onClick={async () => {
                      setStatus('loading');
                      const res = await confirmEmailByAdmin(emailParam);
                      if (res?.success) {
                        router.push('/auth/login?verified=true');
                      } else {
                        setStatus('error');
                        setMessage(res?.error || 'Server-side verification failed');
                      }
                    }}
                  >
                    Try server-side verification
                  </Button>
                </div>
              )}
            </>
          )}

          <div className="pt-6 border-t border-neutral-100 w-full text-center">
            <p className="text-xs text-neutral-400">
              Redirecting in <span className="font-bold text-black">{countdown}</span> seconds...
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
        <Loader2 className="w-8 h-8 animate-spin text-neutral-400" />
      </div>
    }>
      <VerifyEmailContent />
    </Suspense>
  );
}
