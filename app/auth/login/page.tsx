"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Loader2, Compass, Check } from "lucide-react";
import { signInUser } from "@/app/actions/auth-actions";
import { getSafeRedirectPath } from "@/lib/helpers/auth-redirect";
import { AuthCyberShell } from "@/components/auth/auth-cyber-shell";
import { useAuth } from "@/contexts/auth-context";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { retryAuth } = useAuth();
  const redirectPath = getSafeRedirectPath(
    searchParams.get("redirect") ?? searchParams.get("redirectTo"),
    "/",
  );
  const verified = searchParams.get("verified") === "true";
  const emailSent = searchParams.get("emailSent") === "true";
  const error = searchParams.get("error");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    setIsLoading(true);
    let navigationStarted = false;

    try {
      const result = await signInUser(email, password, "customer");

      if (!result.success) {
        toast.error(result.error || "Login failed");

        if (result.redirectTo) {
          const safeTarget = getSafeRedirectPath(result.redirectTo, "/auth/login");
          const verifyUrl = new URL(safeTarget, window.location.origin);
          if (
            verifyUrl.pathname === "/auth/verify-email" &&
            redirectPath !== "/"
          ) {
            verifyUrl.searchParams.set("redirectTo", redirectPath);
          }
          navigationStarted = true;
          router.replace(verifyUrl.pathname + verifyUrl.search + verifyUrl.hash);
        }
        return;
      }

      toast.success("Welcome back!");
      await retryAuth();

      const target =
        redirectPath !== "/"
          ? redirectPath
          : getSafeRedirectPath(result.redirectTo, "/");

      navigationStarted = true;
      router.replace(target);
    } catch (err) {
      navigationStarted = false;
      console.error("Login unexpected error:", err);
      toast.error("An unexpected error occurred.");
    } finally {
      if (!navigationStarted) setIsLoading(false);
    }
  };

  return (
    <AuthCyberShell
      kanji="冒険"
      nodeCode="01"
      nodeLabel="SECTOR.01 // 冒険 MEMBER-NODE"
      portalSubtitle="MEMBER ACCESS"
      sectorTag="AUTH-01"
      badgeText="Explorer Account"
      badgeIcon={<Compass className="h-3.5 w-3.5 text-[#E10600]" />}
      title="Welcome Back"
      japaneseSubtitle="おかえりなさい"
      description="Sign in to access your account, track orders, and continue your adventure with us."
      mobileSubtitle="Member Sign In"
    >
      {verified && (
        <div className="mb-4 rounded-lg bg-emerald-50 border border-emerald-200 p-3 flex items-center gap-3">
          <div className="w-7 h-7 bg-emerald-600 flex items-center justify-center shrink-0">
            <Check className="w-4 h-4 text-white" />
          </div>
          <div>
            <p className="text-xs font-semibold text-emerald-900">
              Email Verified Successfully
            </p>
            <p className="text-[11px] text-emerald-700">
              You can now sign in to your account
            </p>
          </div>
        </div>
      )}

      {emailSent && (
        <div className="mb-4 bg-sky-50 border border-sky-200 p-3 text-xs text-sky-900">
          Registration is complete. Check your email and click the confirmation
          button from Supabase to activate your account.
        </div>
      )}

      {error === "unverified" && (
        <div className="mb-4 rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
          Account not verified. Please check your email and click the verification link.
          If the link expires (after ~5 minutes) the unverified account will be removed and you will need to sign up again.
        </div>
      )}

      <div className="mb-6">
        <div className="mb-2 flex items-center justify-between border-b border-neutral-200 pb-2 font-mono text-[10px] tracking-[0.22em] text-neutral-500 uppercase">
          <span>AUTH.GATE // SIGN-IN</span>
          <span className="flex items-center gap-1.5 text-neutral-600">
            <span className="h-1.5 w-1.5 rounded-full bg-[#E10600]" />
            ACTIVE
          </span>
        </div>
        <h2 className="font-heading text-2xl font-bold text-black">
          Sign In
        </h2>
        <p className="text-sm text-neutral-500 mt-1">
          Enter your credentials to continue
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="email" className="text-sm font-medium text-black">
            Email Address
          </Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="name@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            disabled={isLoading}
            className="h-11 rounded-[8px] bg-neutral-50/90 border-neutral-200 text-black placeholder:text-neutral-400 focus-visible:border-[#E10600] focus-visible:bg-white focus-visible:ring-0"
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label
              htmlFor="password"
              className="text-sm font-medium text-black"
            >
              Password
            </Label>
            <Link
              href={`/auth/forgot-password?returnTo=${encodeURIComponent(
                redirectPath === "/" ? "/auth/login" : redirectPath,
              )}`}
              className="font-mono text-[11px] text-neutral-500 hover:text-[#E10600] transition-colors"
            >
              Forgot password?
            </Link>
          </div>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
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
              <span>Signing in...</span>
            </>
          ) : (
            "Sign In"
          )}
        </Button>
      </form>

      <div className="mt-6 border-t border-neutral-200 pt-4 text-center">
        <p className="text-sm text-neutral-500">
          Don&apos;t have an account?{" "}
          <Link
            href={`/auth/sign-up?redirectTo=${encodeURIComponent(redirectPath)}`}
            className="text-[#E10600] font-medium hover:underline"
          >
            Create account
          </Link>
        </p>
      </div>
    </AuthCyberShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="h-dvh w-full flex items-center justify-center bg-white">
          <Loader2 className="h-8 w-8 animate-spin text-neutral-400" />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}