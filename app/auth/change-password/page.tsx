"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Loader2, ArrowLeft, KeyRound, Check } from "lucide-react";
import { changePassword } from "@/app/actions/auth-actions";
import { AuthCyberShell } from "@/components/auth/auth-cyber-shell";

function ChangePasswordForm() {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (newPassword !== confirmPassword) {
      toast.error("New passwords do not match");
      return;
    }

    if (newPassword.length < 8) {
      toast.error("Password must be at least 8 characters long");
      return;
    }

    setIsLoading(true);

    try {
      const result = await changePassword(currentPassword, newPassword);

      if (!result.success) {
        toast.error(result.error || "Failed to change password");
      } else {
        toast.success("Password changed successfully!");
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
        router.push("/account/settings");
      }
    } catch (error) {
      toast.error("An error occurred. Please try again.");
      console.error("[changePassword] Unexpected error:", error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthCyberShell
      kanji="鍵"
      nodeCode="05"
      nodeLabel="SECTOR.05 // 鍵 SECURITY-NODE"
      portalSubtitle="SECURITY SETTINGS"
      sectorTag="AUTH-05"
      badgeText="Account Security"
      badgeIcon={<KeyRound className="h-3.5 w-3.5 text-[#E10600]" />}
      title="Secure Your Account"
      japaneseSubtitle="パスワード変更"
      description="Change your password to keep your account safe and secure. Choose a strong password with a mix of characters."
      mobileSubtitle="Change Password"
    >
      <div className="mb-4">
        <Link
          href="/account/settings"
          className="inline-flex items-center gap-1.5 font-mono text-xs tracking-wider text-neutral-500 transition-colors hover:text-black"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Settings
        </Link>
      </div>

      <div className="mb-4">
        <div className="mb-2 flex items-center justify-between border-b border-neutral-200 pb-2 font-mono text-[10px] tracking-[0.22em] text-neutral-500 uppercase">
          <span>AUTH.GATE // ROTATE-KEY</span>
          <span className="flex items-center gap-1.5 text-neutral-600">
            <span className="h-1.5 w-1.5 rounded-full bg-[#E10600]" />
            PROTECTED
          </span>
        </div>
        <h2 className="font-heading text-2xl font-bold text-black">
          Change Password
        </h2>
        <p className="text-xs text-neutral-500 mt-0.5">
          Update your password to keep your account secure
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <Label
              htmlFor="current"
              className="text-xs font-medium text-black"
            >
              Current Password
            </Label>
            <span className="font-mono text-[10px] text-neutral-400">
              Verified first
            </span>
          </div>
          <Input
            id="current"
            type="password"
            placeholder="Enter your current password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            disabled={isLoading}
            className="h-10 rounded-[8px] bg-neutral-50/90 border-neutral-200 text-black placeholder:text-neutral-400 focus-visible:border-[#E10600] focus-visible:bg-white focus-visible:ring-0"
          />
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <Label htmlFor="new" className="text-xs font-medium text-black">
              New Password
            </Label>
            <span className="font-mono text-[10px] text-neutral-400">
              Min. 8 chars
            </span>
          </div>
          <Input
            id="new"
            type="password"
            placeholder="Enter your new password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            disabled={isLoading}
            className="h-10 rounded-[8px] bg-neutral-50/90 border-neutral-200 text-black placeholder:text-neutral-400 focus-visible:border-[#E10600] focus-visible:bg-white focus-visible:ring-0"
          />
        </div>

        <div className="space-y-1">
          <Label
            htmlFor="confirm"
            className="text-xs font-medium text-black"
          >
            Confirm Password
          </Label>
          <Input
            id="confirm"
            type="password"
            placeholder="Confirm your new password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            disabled={isLoading}
            className="h-10 rounded-[8px] bg-neutral-50/90 border-neutral-200 text-black placeholder:text-neutral-400 focus-visible:border-[#E10600] focus-visible:bg-white focus-visible:ring-0"
          />
        </div>

        {/* Compact Strong Password Tips */}
        <div className="rounded-lg bg-neutral-50 border border-neutral-200 p-3 space-y-1.5">
          <h4 className="font-mono text-[10px] font-semibold tracking-wider text-neutral-600 uppercase">
            Strong Password Tips
          </h4>
          <ul className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-neutral-600">
            <li className="flex items-center gap-1.5">
              <Check className="h-3 w-3 text-[#E10600] shrink-0" />
              <span>Upper &amp; lowercase</span>
            </li>
            <li className="flex items-center gap-1.5">
              <Check className="h-3 w-3 text-[#E10600] shrink-0" />
              <span>Numbers &amp; symbols</span>
            </li>
            <li className="flex items-center gap-1.5">
              <Check className="h-3 w-3 text-[#E10600] shrink-0" />
              <span>No personal info</span>
            </li>
            <li className="flex items-center gap-1.5">
              <Check className="h-3 w-3 text-[#E10600] shrink-0" />
              <span>No reused passwords</span>
            </li>
          </ul>
        </div>

        <Button
          type="submit"
          className="group relative overflow-hidden w-full h-10 rounded-full bg-black text-white font-semibold tracking-wide hover:bg-neutral-800"
          disabled={isLoading}
        >
          <span className="absolute bottom-0 left-0 h-[3px] w-0 bg-[#E10600] transition-all duration-300 group-hover:w-full" />
          {isLoading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Updating Password...
            </>
          ) : (
            "Update Password"
          )}
        </Button>
      </form>

      <div className="mt-4 border-t border-neutral-200 pt-3 text-center">
        <p className="text-xs text-neutral-500">
          Need help?{" "}
          <Link
            href="/auth/forgot-password?returnTo=/account/settings"
            className="text-[#E10600] font-medium hover:underline"
          >
            Reset your password
          </Link>
        </p>
      </div>
    </AuthCyberShell>
  );
}

export default function ChangePasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="h-dvh w-full flex items-center justify-center bg-white">
          <Loader2 className="h-8 w-8 animate-spin text-neutral-400" />
        </div>
      }
    >
      <ChangePasswordForm />
    </Suspense>
  );
}