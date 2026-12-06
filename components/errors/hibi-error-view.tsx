"use client";

import React from "react";
import {
  AlertCircle,
  Compass,
  Home,
  Lock,
  RefreshCw,
  ServerOff,
  WifiOff,
} from "lucide-react";
import {
  classifyError,
  type ClassifiedError,
  type ErrorCategory,
  type HibiErrorCode,
} from "@/lib/errors/error-classifier";
import {
  CyberGridBackdrop,
  CyberHudLines,
  HankoStamp,
} from "@/components/ui/neo-tokyo-accents";
import { HikaruLogoMinimal } from "@/components/ui/hikaru-logo";

export interface HibiErrorViewProps {
  error?: unknown;
  classified?: ClassifiedError;
  title?: string;
  message?: string;
  code?: HibiErrorCode;
  category?: ErrorCategory;
  httpStatus?: number;
  showRetry?: boolean;
  onRetry?: () => void;
  homeHref?: string;
  loginHref?: string;
  showLogin?: boolean;
}

interface VisualAccentPreset {
  Icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  hudCode: string;
  japaneseTag: string;
  englishSubtitle: string;
  kanjiAccent: string;
  hankoTop: string;
  hankoBottom: string;
  hankoVariant: "red" | "slate";
  kanjiWatermark: string;
  badgeClass: string;
}

function resolveVisualPreset(
  code: HibiErrorCode,
  category: ErrorCategory,
): VisualAccentPreset {
  if (category === "NETWORK_ERROR") {
    return {
      Icon: WifiOff,
      hudCode: "NET // LINK-INTERRUPTED",
      japaneseTag: "\u901a\u4fe1\u65ad\u7d76",
      englishSubtitle: "CONNECTION INTERRUPTED",
      kanjiAccent: "\u901a\u4fe1\u65ad\u7d76",
      hankoTop: "\u901a\u4fe1",
      hankoBottom: "\u65ad\u7d76",
      hankoVariant: "red",
      kanjiWatermark: "\u7db2",
      badgeClass: "border-red-200 bg-red-50/80 text-red-700",
    };
  }

  if (category === "SUPABASE_ERROR" || code === "AUTH_SERVICE_UNAVAILABLE") {
    return {
      Icon: ServerOff,
      hudCode: "SYS // NODE-DEGRADED",
      japaneseTag: "\u30b7\u30b9\u30c6\u30e0\u4fdd\u5b88",
      englishSubtitle: "SERVICE TEMPORARILY UNAVAILABLE",
      kanjiAccent: "\u63a5\u7d9a\u969c\u5bb3",
      hankoTop: "\u4fdd\u5b88",
      hankoBottom: "\u4e2d\u65ad",
      hankoVariant: "red",
      kanjiWatermark: "\u5f85",
      badgeClass: "border-amber-200 bg-amber-50/80 text-amber-800",
    };
  }

  if (category === "AUTH_ERROR") {
    return {
      Icon: Lock,
      hudCode: "AUTH // ACCESS-GATE",
      japaneseTag: "\u8a8d\u8a3c\u30bb\u30c3\u30b7\u30e7\u30f3",
      englishSubtitle: "AUTHENTICATION REQUIRED",
      kanjiAccent: "\u8a8d\u8a3c\u7121\u52b9",
      hankoTop: "\u8a8d\u8a3c",
      hankoBottom: "\u518d\u5165",
      hankoVariant: "red",
      kanjiWatermark: "\u9375",
      badgeClass: "border-red-200 bg-red-50/80 text-red-700",
    };
  }

  if (code === "NOT_FOUND") {
    return {
      Icon: Compass,
      hudCode: "NAV // SECTOR-404",
      japaneseTag: "\u7d4c\u8def\u4e0d\u660e",
      englishSubtitle: "SECTOR NOT FOUND",
      kanjiAccent: "\u7d4c\u8def\u4e0d\u660e",
      hankoTop: "\u8ff7\u8def",
      hankoBottom: "\u4e0d\u660e",
      hankoVariant: "slate",
      kanjiWatermark: "\u8ff7",
      badgeClass: "border-slate-200 bg-slate-100/80 text-slate-800",
    };
  }

  return {
    Icon: AlertCircle,
    hudCode: "CORE // SYSTEM-FAULT",
    japaneseTag: "\u30b7\u30b9\u30c6\u30e0\u7570\u5e38",
    englishSubtitle: "UNEXPECTED SYSTEM FAULT",
    kanjiAccent: "\u7570\u5e38\u767a\u751f",
    hankoTop: "\u8b66\u544a",
    hankoBottom: "\u7570\u5e38",
    hankoVariant: "red",
    kanjiWatermark: "\u8b66",
    badgeClass: "border-red-200 bg-red-50/80 text-red-700",
  };
}

export function HibiErrorView({
  error,
  classified: providedClassified,
  title,
  message,
  code,
  category,
  httpStatus,
  showRetry,
  onRetry,
  homeHref = "/",
  loginHref = "/auth/login",
  showLogin,
}: HibiErrorViewProps) {
  const baseClassified =
    providedClassified ??
    (error !== undefined
      ? classifyError(error)
      : {
          category: category ?? "APPLICATION_ERROR",
          code: code ?? "UNEXPECTED_SERVER_ERROR",
          httpStatus: httpStatus ?? 500,
          title: title ?? "System Error",
          userMessage:
            message ??
            "An unexpected system error occurred. Please try again shortly.",
          isTransient: false,
          isRetryable: true,
          requiresLogin: false,
        });

  const effectiveCategory = category ?? baseClassified.category;
  const effectiveCode = code ?? baseClassified.code;
  const effectiveStatus = httpStatus ?? baseClassified.httpStatus;
  const effectiveTitle = title ?? baseClassified.title;
  const effectiveMessage = message ?? baseClassified.userMessage;

  const canRetry =
    showRetry !== undefined
      ? showRetry
      : baseClassified.isRetryable && effectiveCode !== "NOT_FOUND";

  const shouldShowLogin =
    showLogin !== undefined
      ? showLogin
      : baseClassified.requiresLogin || effectiveCategory === "AUTH_ERROR";

  const preset = resolveVisualPreset(effectiveCode, effectiveCategory);
  const { Icon } = preset;

  const handleRetryClick = () => {
    if (onRetry) {
      onRetry();
      return;
    }
    if (typeof window !== "undefined") {
      window.location.reload();
    }
  };

  return (
    <section className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-white px-4 py-12 text-slate-950 sm:px-6 lg:px-10">
      <CyberGridBackdrop />
      <CyberHudLines code={preset.hudCode} japaneseTag={preset.japaneseTag} />

      <div
        aria-hidden="true"
        className="pointer-events-none select-none hidden sm:flex items-center gap-2 absolute left-8 top-8 z-[1] font-mono text-[10px] tracking-[0.25em] text-slate-400/80"
      >
        <span className="text-red-600/75 font-bold">+</span>
        <span>NTK-2099 // OUTDOOR SPEC</span>
      </div>

      {/* Centered Card */}
      <div className="relative z-10 mx-auto w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200/80 bg-white/95 p-7 text-center shadow-sm backdrop-blur-xs sm:p-10">
        {/* Top Brand Row & Hanko Stamp */}
        <div className="mb-7 flex items-center justify-between gap-4 border-b border-slate-100 pb-5 text-left">
          <a
            href={homeHref}
            className="inline-flex items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600/40 rounded"
          >
            <HikaruLogoMinimal />
          </a>

          <HankoStamp
            topChar={preset.hankoTop}
            bottomChar={preset.hankoBottom}
            subLabel="HIBI.JP"
            variant={preset.hankoVariant}
            className="-rotate-6 scale-90 origin-center"
          />
        </div>

        {/* Centered Main Content */}
        <div className="relative z-10 flex flex-col items-center text-center">
          {/* Bilingual Subtitle */}
          <div className="mb-4 flex items-center justify-center gap-2.5">
            <div className="h-0.5 w-6 rounded-full bg-red-600" />
            <span className="text-[11px] font-bold uppercase tracking-[0.22em] text-slate-400">
              {preset.englishSubtitle}
            </span>
            <div className="h-0.5 w-6 rounded-full bg-red-600" />
          </div>

          {/* Larger Error Number */}
          <div
            className={`mb-4 inline-flex items-center justify-center gap-2.5 rounded-xl border px-4 py-1.5 font-mono text-3xl font-black tracking-tight sm:text-4xl ${preset.badgeClass}`}
          >
            <Icon className="h-6 w-6 shrink-0" aria-hidden={true} />
            <span>{effectiveStatus}</span>
          </div>

          {/* Title Without Underline + Kanji Accent */}
          <h1 className="font-heading flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl leading-[1.2]">
            <span>{effectiveTitle}</span>
            <span className="font-bold text-red-600" aria-hidden="true">
              /
            </span>
            <span className="text-lg font-bold tracking-widest text-slate-400 sm:text-xl">
              {preset.kanjiAccent}
            </span>
          </h1>

          {/* Description */}
          <p className="mt-3.5 max-w-md text-sm leading-relaxed text-slate-600 sm:text-base antialiased">
            {effectiveMessage}
          </p>

          {/* Transient Outage Session Reassurance */}
          {baseClassified.isTransient && (
            <div className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200/80 bg-slate-50/90 px-3.5 py-2 text-xs text-slate-600">
              <span
                className="h-2 w-2 shrink-0 rounded-full bg-red-600"
                aria-hidden="true"
              />
              <span>
                Temporary disruption — your session and cart remain safe.
              </span>
              <span className="text-slate-400">{"/ \u4e00\u6642\u969c\u5bb3"}</span>
            </div>
          )}

          {/* Centered Action Buttons */}
          <div className="mt-8 flex w-full flex-col items-center justify-center gap-3 sm:flex-row">
            {canRetry && (
              <button
                type="button"
                onClick={handleRetryClick}
                className="group relative inline-flex w-full items-center justify-center gap-2 overflow-hidden rounded-lg bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-950/20 sm:w-auto"
              >
                <RefreshCw
                  className="h-4 w-4 text-red-500 transition-transform duration-300 group-hover:rotate-180"
                  aria-hidden="true"
                />
                <span>Retry</span>
              </button>
            )}

            {shouldShowLogin && (
              <a
                href={loginHref}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-950/20 sm:w-auto"
              >
                <Lock className="h-4 w-4 text-red-500" aria-hidden="true" />
                <span>Sign In Again</span>
              </a>
            )}

            <a
              href={homeHref}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-950 focus:outline-none focus:ring-2 focus:ring-slate-200 sm:w-auto"
            >
              <Home className="h-4 w-4 text-slate-500" aria-hidden="true" />
              <span>Back to Home</span>
            </a>
          </div>
        </div>

        {/* Subtle Large Kanji Watermark */}
        <span
          aria-hidden="true"
          className="pointer-events-none select-none absolute -bottom-5 -right-2 text-[112px] font-black leading-none text-slate-100/85 tracking-tighter"
        >
          {preset.kanjiWatermark}
        </span>
      </div>
    </section>
  );
}