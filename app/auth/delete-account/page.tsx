"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, m } from "motion/react";
import { toast } from "sonner";
import {
  ArrowLeft,
  AlertTriangle,
  Copy,
  Check,
  Loader2,
  ShieldAlert,
  Lock,
  ExternalLink,
} from "lucide-react";
import { AuthCyberShell } from "@/components/auth/auth-cyber-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/auth-context";
import {
  verifyAccountDeletionEligibility,
  executeCustomerAccountDeletion,
  type DeletionBlocker,
} from "@/app/actions/account-settings";
import {
  DELETE_CONFIRMATION_PHRASE,
  DELETE_FINAL_KEYWORD,
} from "@/lib/account/deletion-constants";

type DeletionStep = "verify" | "phrase" | "final";

const STEP_EASE = [0.22, 1, 0.36, 1] as const;
const COUNTDOWN_SECONDS = 10;

export default function DeleteAccountPage() {
  const router = useRouter();
  const { user, loading: authLoading, retryAuth } = useAuth();

  const [step, setStep] = useState<DeletionStep>("verify");

  // Step 1 state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [blockers, setBlockers] = useState<DeletionBlocker[]>([]);

  // Step 2 state
  const [phraseInput, setPhraseInput] = useState("");
  const [copiedPhrase, setCopiedPhrase] = useState(false);

  // Step 3 state
  const [finalInput, setFinalInput] = useState("");
  const [countdown, setCountdown] = useState(COUNTDOWN_SECONDS);
  const [isDeleting, setIsDeleting] = useState(false);

  // Protect route: customer only
  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace("/auth/login?redirect=/auth/delete-account");
      return;
    }
    if (user.role === "admin") {
      router.replace("/admin/dashboard");
    }
  }, [authLoading, user, router]);

  // Countdown timer for final step
  useEffect(() => {
    if (step !== "final") return;

    const interval = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [step]);

  const handleVerifySubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isVerifying) return;

    setVerifyError(null);
    setBlockers([]);
    setIsVerifying(true);

    try {
      const result = await verifyAccountDeletionEligibility(email, password);
      if (!result.success) {
        setVerifyError(
          result.error || "Unable to verify your credentials.",
        );
        if (result.blockers && result.blockers.length > 0) {
          setBlockers(result.blockers);
        }
        toast.error(result.error || "Verification failed");
        return;
      }

      setPassword("");
      setPhraseInput("");
      setStep("phrase");
      toast.success("Identity verified. Complete the phrase confirmation.");
    } catch {
      setVerifyError("An unexpected error occurred. Please try again.");
      toast.error("Verification failed");
    } finally {
      setIsVerifying(false);
    }
  };

  const handleCopyPhrase = async () => {
    try {
      await navigator.clipboard.writeText(DELETE_CONFIRMATION_PHRASE);
      setCopiedPhrase(true);
      toast.success("Confirmation phrase copied to clipboard");
      window.setTimeout(() => setCopiedPhrase(false), 2500);
    } catch {
      toast.error("Could not copy automatically. Please select and copy the text manually.");
    }
  };

  const handlePhraseSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (phraseInput.trim() !== DELETE_CONFIRMATION_PHRASE) {
      toast.error("Please enter the exact confirmation phrase shown above.");
      return;
    }
    setFinalInput("");
    setCountdown(COUNTDOWN_SECONDS);
    setStep("final");
  };

  const handleFinalDeleteSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isDeleting || countdown > 0) return;

    if (finalInput.trim().toUpperCase() !== DELETE_FINAL_KEYWORD) {
      toast.error(`Type ${DELETE_FINAL_KEYWORD} to proceed.`);
      return;
    }

    setIsDeleting(true);
    try {
      const result = await executeCustomerAccountDeletion(
        phraseInput,
        finalInput,
      );

      if (!result.success) {
        toast.error(result.error || "Account deletion failed.");
        if (result.error?.toLowerCase().includes("expired")) {
          setStep("verify");
        }
        return;
      }

      toast.success("Your account has been permanently deleted.");
      await retryAuth();
      router.replace("/?accountDeleted=true");
      router.refresh();
    } catch {
      toast.error("An unexpected error occurred during account deletion.");
    } finally {
      setIsDeleting(false);
    }
  };

  const phraseMatched = phraseInput.trim() === DELETE_CONFIRMATION_PHRASE;
  const finalKeywordMatched =
    finalInput.trim().toUpperCase() === DELETE_FINAL_KEYWORD;

  return (
    <AuthCyberShell
      kanji="消"
      nodeCode="06"
      nodeLabel="SECTOR.06 // 消 TERMINATION-NODE"
      portalSubtitle="ACCOUNT TERMINATION"
      sectorTag="AUTH-06"
      badgeText="Danger Zone // Permanent Action"
      badgeIcon={<ShieldAlert className="h-3.5 w-3.5 text-[#E10600]" />}
      title="Delete Account"
      japaneseSubtitle="アカウント永久削除"
      description="Complete the three-step security verification to permanently erase your customer profile and personal data."
      mobileSubtitle="Delete Account"
    >
      <div className="mb-3 flex items-center justify-between">
        <Link
          href="/account/settings"
          className="inline-flex items-center gap-1.5 font-mono text-xs tracking-wider text-neutral-500 transition-colors hover:text-black"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Settings
        </Link>

        {/* Step Indicator */}
        <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold tracking-widest text-neutral-400">
          <span className={step === "verify" ? "text-[#E10600]" : "text-neutral-900"}>
            01
          </span>
          <span>/</span>
          <span className={step === "phrase" ? "text-[#E10600]" : step === "final" ? "text-neutral-900" : ""}>
            02
          </span>
          <span>/</span>
          <span className={step === "final" ? "text-[#E10600]" : ""}>
            03
          </span>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {authLoading || !user ? (
          <m.div
            key="loading"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: STEP_EASE }}
            className="flex flex-col items-center justify-center space-y-3 rounded-lg border border-neutral-200 bg-neutral-50/70 py-10 text-center"
            role="status"
          >
            <Loader2 className="h-6 w-6 animate-spin text-[#E10600]" />
            <p className="font-mono text-xs uppercase tracking-wider text-neutral-600">
              Checking customer session...
            </p>
          </m.div>
        ) : step === "verify" ? (
          <m.div
            key="step-verify"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25, ease: STEP_EASE }}
          >
            <div className="mb-4">
              <div className="mb-2 flex items-center justify-between border-b border-neutral-200 pb-2 font-mono text-[10px] uppercase tracking-[0.22em] text-neutral-500">
                <span>STEP.01 // CREDENTIAL &amp; ORDER CHECK</span>
                <span className="flex items-center gap-1.5 text-[#E10600]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#E10600]" />
                  RESTRICTED
                </span>
              </div>
              <h2 className="font-heading text-xl font-bold text-black sm:text-2xl">
                Verify Your Identity
              </h2>
              <p className="mt-0.5 text-xs text-neutral-500">
                Enter your email and password to check active orders and unlock deletion.
              </p>
            </div>

            {verifyError && (
              <div
                role="alert"
                className="mb-3.5 space-y-2.5 rounded-lg border border-[#E10600]/40 bg-red-50/80 p-3 text-xs text-red-950"
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#E10600]" />
                  <p className="font-semibold leading-snug">{verifyError}</p>
                </div>

                {blockers.length > 0 && (
                  <div className="space-y-2 border-t border-red-200/80 pt-2">
                    {blockers.map((blocker) => (
                      <div
                        key={blocker.type}
                        className="flex flex-col justify-between gap-2 bg-white/90 p-2.5 sm:flex-row sm:items-center"
                      >
                        <div className="min-w-0">
                          <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#E10600]">
                            {blocker.title}
                          </p>
                          <p className="mt-0.5 text-[11px] leading-snug text-neutral-600">
                            {blocker.description}
                          </p>
                        </div>
                        <Link
                          href={blocker.actionHref}
                          className="inline-flex shrink-0 items-center gap-1 bg-black px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-white transition-colors hover:bg-neutral-800"
                        >
                          {blocker.actionLabel}
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <form onSubmit={handleVerifySubmit} className="space-y-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="delete-email" className="text-xs font-medium text-black">
                  Account Email Address
                </Label>
                <Input
                  id="delete-email"
                  type="email"
                  autoComplete="email"
                  placeholder="Enter your account email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  disabled={isVerifying}
                  className="h-10 rounded-[8px] border-neutral-200 bg-neutral-50/90 text-black placeholder:text-neutral-400 focus-visible:border-[#E10600] focus-visible:bg-white focus-visible:ring-0"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="delete-password" className="text-xs font-medium text-black">
                  Current Password
                </Label>
                <Input
                  id="delete-password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="Enter your current password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  disabled={isVerifying}
                  className="h-10 rounded-[8px] border-neutral-200 bg-neutral-50/90 text-black placeholder:text-neutral-400 focus-visible:border-[#E10600] focus-visible:bg-white focus-visible:ring-0"
                />
              </div>

              <Button
                type="submit"
                disabled={isVerifying}
                className="group relative overflow-hidden h-11 w-full rounded-full bg-black font-semibold tracking-wide text-white hover:bg-neutral-800"
              >
                <span className="absolute bottom-0 left-0 h-[3px] w-0 bg-[#E10600] transition-all duration-300 group-hover:w-full" />
                {isVerifying ? (
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Checking Credentials &amp; Orders...
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-2">
                    <Lock className="h-3.5 w-3.5" />
                    Verify &amp; Continue
                  </span>
                )}
              </Button>
            </form>
          </m.div>
        ) : step === "phrase" ? (
          <m.div
            key="step-phrase"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25, ease: STEP_EASE }}
          >
            <div className="mb-4">
              <div className="mb-2 flex items-center justify-between border-b border-neutral-200 pb-2 font-mono text-[10px] uppercase tracking-[0.22em] text-neutral-500">
                <span>STEP.02 // PHRASE CHALLENGE</span>
                <span className="flex items-center gap-1.5 text-amber-600">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                  CONFIRMATION
                </span>
              </div>
              <h2 className="font-heading text-xl font-bold text-black sm:text-2xl">
                Copy Confirmation Text
              </h2>
              <p className="mt-0.5 text-xs text-neutral-500">
                Copy the exact security phrase below and paste it into the input box to continue.
              </p>
            </div>

            <div className="mb-4 flex items-center justify-between gap-2 rounded-lg border border-neutral-300 bg-neutral-100/90 px-3.5 py-2.5">
              <code className="select-all font-mono text-xs font-bold tracking-wider text-black sm:text-sm">
                {DELETE_CONFIRMATION_PHRASE}
              </code>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void handleCopyPhrase()}
                className="h-8 shrink-0 rounded-full border-neutral-300 bg-white px-2.5 font-mono text-[10px] font-bold uppercase tracking-wider text-black hover:bg-neutral-50"
              >
                {copiedPhrase ? (
                  <>
                    <Check className="mr-1 h-3 w-3 text-emerald-600" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="mr-1 h-3 w-3" />
                    Copy
                  </>
                )}
              </Button>
            </div>

            <form onSubmit={handlePhraseSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="phrase-input" className="text-xs font-medium text-black">
                  Paste or Type Confirmation Phrase
                </Label>
                <Input
                  id="phrase-input"
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder={DELETE_CONFIRMATION_PHRASE}
                  value={phraseInput}
                  onChange={(e) => setPhraseInput(e.target.value)}
                  required
                  className="h-10 rounded-[8px] border-neutral-200 bg-neutral-50/90 font-mono text-xs text-black placeholder:text-neutral-400 focus-visible:border-[#E10600] focus-visible:bg-white focus-visible:ring-0"
                />
              </div>

              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setStep("verify")}
                  className="h-10 w-full rounded-full border-neutral-300 text-xs font-semibold text-black hover:bg-neutral-50 sm:w-auto sm:px-5"
                >
                  Back
                </Button>
                <Button
                  type="submit"
                  disabled={!phraseMatched}
                  className="group relative overflow-hidden h-10 w-full flex-1 rounded-full bg-black text-xs font-semibold uppercase tracking-wider text-white hover:bg-neutral-800 disabled:opacity-40"
                >
                  <span className="absolute bottom-0 left-0 h-[3px] w-0 bg-[#E10600] transition-all duration-300 group-hover:w-full" />
                  Continue to Final Warning
                </Button>
              </div>
            </form>
          </m.div>
        ) : (
          <m.div
            key="step-final"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25, ease: STEP_EASE }}
          >
            <div className="mb-3.5">
              <div className="mb-2 flex items-center justify-between border-b border-red-200 pb-2 font-mono text-[10px] uppercase tracking-[0.22em] text-[#E10600]">
                <span>STEP.03 // FINAL IRREVERSIBLE WARNING</span>
                <span className="flex items-center gap-1.5 font-bold">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#E10600]" />
                  CRITICAL
                </span>
              </div>
              <h2 className="font-heading text-xl font-bold text-black sm:text-2xl">
                Final Account Warning
              </h2>
              <p className="mt-0.5 text-xs text-neutral-600">
                Once deleted, your customer account, saved addresses, wishlist, and profile data cannot be recovered.
              </p>
            </div>

            <div className="mb-3.5 rounded-lg border border-[#E10600]/40 bg-red-50/70 p-3 text-xs text-red-950">
              <p className="font-bold uppercase tracking-wider text-[#E10600]">
                Permanent Erasure Notice
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-neutral-700">
                Type <span className="font-mono font-bold text-black">{DELETE_FINAL_KEYWORD}</span> below and wait for the safety countdown to finish before clicking the final delete button.
              </p>
            </div>

            <form onSubmit={handleFinalDeleteSubmit} className="space-y-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="final-confirm-input" className="text-xs font-medium text-black">
                  Type <span className="font-mono font-bold text-[#E10600]">{DELETE_FINAL_KEYWORD}</span> to unlock deletion
                </Label>
                <Input
                  id="final-confirm-input"
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder={DELETE_FINAL_KEYWORD}
                  value={finalInput}
                  onChange={(e) => setFinalInput(e.target.value)}
                  disabled={isDeleting}
                  required
                  className="h-10 rounded-[8px] border-red-200 bg-red-50/20 font-mono text-xs uppercase text-black placeholder:text-neutral-400 focus-visible:border-[#E10600] focus-visible:bg-white focus-visible:ring-0"
                />
              </div>

              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isDeleting}
                  onClick={() => setStep("phrase")}
                  className="h-11 w-full rounded-full border-neutral-300 text-xs font-semibold text-black hover:bg-neutral-50 sm:w-auto sm:px-5"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isDeleting || countdown > 0 || !finalKeywordMatched}
                  className="h-11 w-full flex-1 rounded-full bg-[#E10600] text-xs font-bold uppercase tracking-wider text-white tabular-nums hover:bg-red-700 disabled:bg-neutral-300 disabled:text-neutral-600"
                >
                  {isDeleting ? (
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Deleting Account...
                    </span>
                  ) : countdown > 0 ? (
                    `Wait ${countdown}s to Confirm Deletion`
                  ) : (
                    "Permanently Delete Account"
                  )}
                </Button>
              </div>
            </form>
          </m.div>
        )}
      </AnimatePresence>
    </AuthCyberShell>
  );
}