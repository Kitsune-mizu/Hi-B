import type { ReactNode } from "react";
import Link from "next/link";

interface LegalPageShellProps {
  title: string;
  japaneseTitle: string;
  subtitle: string;
  children: ReactNode;
}

export function LegalPageShell({
  title,
  japaneseTitle,
  subtitle,
  children,
}: LegalPageShellProps) {
  return (
    <main className="relative isolate min-h-screen overflow-hidden bg-slate-50 text-slate-800">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[380px] -right-12 -z-10 select-none text-[280px] font-black leading-none text-red-900/[0.025] rotate-12"
      >
        旅
      </div>
      {/* Header */}
      <div className="bg-slate-950 border-b border-slate-900">
        <div className="max-w-5xl mx-auto px-6 py-5 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="relative flex h-10 w-10 items-center justify-center bg-white rounded-lg">
              <span className="text-xl font-black text-slate-950">光</span>
              <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-red-600 rounded-b-lg" />
            </div>

            <div className="flex flex-col leading-none">
              <span className="text-sm font-black tracking-wider text-white">
                HIKARU BOUKEN
              </span>
              <span className="text-[10px] text-slate-500 font-bold tracking-widest mt-1">
                光る冒険
              </span>
            </div>
          </Link>

          <Link
            href="/"
            className="text-xs font-semibold text-slate-400 hover:text-white transition-colors"
          >
            Back to Store
          </Link>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-6 py-12 md:py-16">
        {/* Header Section */}
        <div className="flex items-center gap-3 mb-3">
          <div className="h-0.5 w-6 bg-red-600 rounded-full" />
          <span className="text-[11px] font-bold tracking-[0.25em] text-slate-400 uppercase">
            Legal Information
          </span>
        </div>

        <div className="flex items-end justify-between mb-10">
          <div>
            <h1 className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight uppercase">
              {title}{" "}
              <span className="text-red-600 mx-1.5 font-bold normal-case">
                /
              </span>{" "}
              <span className="normal-case text-xl md:text-2xl font-bold text-slate-700">
                {japaneseTitle}
              </span>
            </h1>

            <p className="mt-1 text-xs font-medium text-slate-400 tracking-wider">
              {subtitle}
            </p>
          </div>
        </div>

        <article className="relative bg-white border border-slate-200 rounded-2xl shadow-sm p-6 md:p-10">

          {/* Japanese Hanko Stamp */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-4 right-6 z-20 flex h-[76px] w-[76px] rotate-12 items-center justify-center border-[3px] border-red-700/20 rounded-sm text-red-700/20"
          >
            <div className="flex h-[62px] w-[62px] items-center justify-center border border-red-700/20">
              <span className="text-5xl font-black leading-none">
                旅
              </span>
            </div>
          </div>

          <p className="text-xs text-slate-400 mb-8">
            Last updated: November 20, 2026
          </p>

          <div className="space-y-9 text-sm leading-7 text-slate-600">
            {children}
          </div>
        </article>

        {/* Legal Navigation */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-6 text-xs font-semibold">
          <Link
            href="/privacy-policy"
            className="text-slate-500 hover:text-red-600 transition-colors"
          >
            Privacy Policy
          </Link>

          <Link
            href="/terms-of-service"
            className="text-slate-500 hover:text-red-600 transition-colors"
          >
            Terms of Service
          </Link>

          <Link
            href="/"
            className="text-slate-500 hover:text-red-600 transition-colors"
          >
            Return to Home
          </Link>
        </div>
      </div>
    </main>
  );
}