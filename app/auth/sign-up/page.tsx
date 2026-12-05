"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { signUpUser } from "@/app/actions/auth-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Loader2, UserPlus } from "lucide-react";
import { AuthCyberShell } from "@/components/auth/auth-cyber-shell";
import { getSafeRedirectPath } from "@/lib/helpers/auth-redirect";

export default function SignUpPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [loginHref, setLoginHref] = useState("/auth/login");

  useEffect(() => {
    const requestedReturnTo = new URLSearchParams(window.location.search).get("redirectTo");
    const safeReturnTo = getSafeRedirectPath(requestedReturnTo, "/");
    setLoginHref(
      safeReturnTo === "/"
        ? "/auth/login"
        : `/auth/login?redirect=${encodeURIComponent(safeReturnTo)}`,
    );
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (password !== confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }

    if (password.length < 8) {
      toast.error("Password must be at least 8 characters");
      return;
    }

    setIsLoading(true);

    try {
      const requestedReturnTo = new URLSearchParams(window.location.search).get("redirectTo");
      const returnTo = getSafeRedirectPath(requestedReturnTo, "/");
      const result = await signUpUser(email, password, name, returnTo);

      if (result.error) {
        toast.error(result.error);
      } else if (result.success && result.redirectTo) {
        toast.success(
          "Registration successful. Check your email for the 5-minute confirmation link.",
        );
        router.push(result.redirectTo);
      }
    } catch (err) {
      console.error("Signup error:", err);
      toast.error("An unexpected error occurred. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthCyberShell
      kanji="旅"
      nodeCode="02"
      nodeLabel="SECTOR.02 // 旅 RECRUIT-NODE"
      portalSubtitle="NEW REGISTRATION"
      sectorTag="AUTH-02"
      badgeText="New Explorer Registration"
      badgeIcon={<UserPlus className="h-3.5 w-3.5 text-[#E10600]" />}
      title="Start Your Journey"
      japaneseSubtitle="冒険を始める"
      description="Join our community of explorers and get access to exclusive gear, early releases, and adventure inspiration."
      mobileSubtitle="Create Account"
      leftExtra={
        <div className="grid grid-cols-3 gap-4 pt-4 border-t border-neutral-200 max-w-md">
          <div>
            <p className="text-xl font-heading font-bold text-black">6+</p>
            <p className="font-mono text-[10px] text-neutral-500 uppercase tracking-wider">
              Premium Brands
            </p>
          </div>
          <div>
            <p className="text-xl font-heading font-bold text-black">100+</p>
            <p className="font-mono text-[10px] text-neutral-500 uppercase tracking-wider">
              Products
            </p>
          </div>
          <div>
            <p className="text-xl font-heading font-bold text-black">1k+</p>
            <p className="font-mono text-[10px] text-neutral-500 uppercase tracking-wider">
              Explorers
            </p>
          </div>
        </div>
      }
    >
      <div className="mb-5">
        <div className="mb-2 flex items-center justify-between border-b border-neutral-200 pb-2 font-mono text-[10px] tracking-[0.22em] text-neutral-500 uppercase">
          <span>AUTH.GATE // REGISTER</span>
          <span className="flex items-center gap-1.5 text-neutral-600">
            <span className="h-1.5 w-1.5 rounded-full bg-[#E10600]" />
            OPEN
          </span>
        </div>
        <h2 className="font-heading text-2xl font-bold text-black">
          Create Account
        </h2>
        <p className="text-sm text-neutral-500 mt-0.5">
          Join us and start your adventure
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div className="space-y-1.5">
          <Label htmlFor="name" className="text-xs font-medium text-black">
            Full Name
          </Label>
          <Input
            id="name"
            type="text"
            placeholder="Your name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            disabled={isLoading}
            className="h-10 rounded-none bg-neutral-50/90 border-neutral-200 text-black placeholder:text-neutral-400 focus-visible:border-[#E10600] focus-visible:bg-white focus-visible:ring-0"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="email" className="text-xs font-medium text-black">
            Email Address
          </Label>
          <Input
            id="email"
            type="email"
            placeholder="name@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            disabled={isLoading}
            className="h-10 rounded-none bg-neutral-50/90 border-neutral-200 text-black placeholder:text-neutral-400 focus-visible:border-[#E10600] focus-visible:bg-white focus-visible:ring-0"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label
              htmlFor="password"
              className="text-xs font-medium text-black"
            >
              Password
            </Label>
            <span className="font-mono text-[10px] text-neutral-400">
              Min. 8 chars
            </span>
          </div>
          <Input
            id="password"
            type="password"
            placeholder="Create a password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            disabled={isLoading}
            className="h-10 rounded-none bg-neutral-50/90 border-neutral-200 text-black placeholder:text-neutral-400 focus-visible:border-[#E10600] focus-visible:bg-white focus-visible:ring-0"
          />
        </div>

        <div className="space-y-1.5">
          <Label
            htmlFor="confirmPassword"
            className="text-xs font-medium text-black"
          >
            Confirm Password
          </Label>
          <Input
            id="confirmPassword"
            type="password"
            placeholder="Confirm your password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            disabled={isLoading}
            className="h-10 rounded-none bg-neutral-50/90 border-neutral-200 text-black placeholder:text-neutral-400 focus-visible:border-[#E10600] focus-visible:bg-white focus-visible:ring-0"
          />
        </div>

        <Button
          type="submit"
          className="group relative w-full h-10 rounded-none bg-black text-white font-semibold tracking-wide hover:bg-neutral-800 mt-1"
          disabled={isLoading}
        >
          <span className="absolute bottom-0 left-0 h-[3px] w-0 bg-[#E10600] transition-all duration-300 group-hover:w-full" />
          {isLoading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Creating account...
            </>
          ) : (
            "Create Account"
          )}
        </Button>
      </form>

      <div className="mt-4 border-t border-neutral-200 pt-3 text-center space-y-1.5">
        <p className="text-sm text-neutral-500">
          Already have an account?{" "}
          <Link
            href={loginHref}
            className="text-[#E10600] font-medium hover:underline"
          >
            Sign in
          </Link>
        </p>
        <p className="text-[11px] text-neutral-400">
          By creating an account, you agree to our Terms of Service and Privacy Policy.
        </p>
      </div>
    </AuthCyberShell>
  );
}