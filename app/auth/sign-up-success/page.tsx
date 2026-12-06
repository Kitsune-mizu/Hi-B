"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { MailCheck } from "lucide-react";
import { AuthCyberShell } from "@/components/auth/auth-cyber-shell";

export default function SignUpSuccessPage() {
  return (
    <AuthCyberShell
      kanji="証"
      nodeCode="02"
      nodeLabel="SECTOR.02 // 証 ACTIVATION-NODE"
      portalSubtitle="REGISTRATION SENT"
      sectorTag="AUTH-02"
      badgeText="Verification Dispatched"
      badgeIcon={<MailCheck className="h-3.5 w-3.5 text-[#E10600]" />}
      title="Check Your Email"
      japaneseSubtitle="メールをご確認ください"
      description="We have sent a confirmation link to verify your email address and activate your Hikaru Bouken account."
      mobileSubtitle="Registration Sent"
    >
      <div className="space-y-5">
        <div className="flex items-center justify-between border-b border-neutral-200 pb-2 font-mono text-[10px] tracking-[0.22em] text-neutral-500 uppercase">
          <span>AUTH.GATE // CONFIRMATION</span>
          <span className="flex items-center gap-1.5 text-[#E10600]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#E10600]" />
            SENT
          </span>
        </div>

        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-neutral-50 border border-neutral-200">
            <MailCheck className="h-6 w-6 text-[#E10600]" />
          </div>
          <div>
            <h2 className="font-heading text-2xl font-bold text-black">
              Check Your Email
            </h2>
            <p className="font-mono text-[10px] tracking-wider text-neutral-500 uppercase">
              Confirmation link dispatched
            </p>
          </div>
        </div>

        <p className="text-sm text-neutral-600 leading-relaxed">
          Click the confirmation link in your email to complete your
          registration and start exploring our gear collection.
        </p>

        <div className="space-y-2.5 pt-1">
          <Link href="/auth/login" className="block">
            <Button className="group relative overflow-hidden w-full h-11 rounded-full bg-black text-white font-semibold hover:bg-neutral-800">
              <span className="absolute bottom-0 left-0 h-[3px] w-0 bg-[#E10600] transition-all duration-300 group-hover:w-full" />
              Back to Sign In
            </Button>
          </Link>
          <Link href="/" className="block">
            <Button
              variant="outline"
              className="w-full h-11 rounded-full border-neutral-300 text-black hover:bg-neutral-50"
            >
              Continue to Homepage
            </Button>
          </Link>
        </div>
      </div>
    </AuthCyberShell>
  );
}