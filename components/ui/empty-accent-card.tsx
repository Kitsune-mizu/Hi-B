"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface EmptyAccentCardProps {
  icon: React.ReactNode;
  title: string;
  japaneseTitle: string;
  japaneseSubtitle: string;
  description: string;
  kanjiWatermark: string;
  action?: React.ReactNode;
  className?: string;
  compact?: boolean;
}

export function EmptyAccentCard({
  icon,
  title,
  japaneseTitle,
  japaneseSubtitle,
  description,
  kanjiWatermark,
  action,
  className,
  compact = false,
}: EmptyAccentCardProps) {
  return (
    <div
      className={cn(
        "relative overflow-hidden bg-white border border-slate-200/60 rounded-2xl shadow-sm flex flex-col items-center justify-center text-center select-none",
        compact ? "py-10 px-5" : "py-14 px-6",
        className,
      )}
    >
      {/* Circular Icon Badge */}
      <div className="relative z-10 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100/80 border border-slate-200/70 text-slate-400 mb-4 shadow-2xs">
        {icon}
      </div>

      {/* Bilingual Header: English / Japanese */}
      <h3 className="relative z-10 font-bold text-sm text-slate-900 tracking-tight flex flex-wrap items-center justify-center gap-x-1.5">
        <span>{title}</span>
        <span className="text-red-600 font-bold">/</span>
        <span className="font-bold text-slate-500 text-xs">{japaneseTitle}</span>
      </h3>

      {/* Secondary Japanese Sub-caption */}
      <p className="relative z-10 text-[11px] font-medium text-slate-400 mt-0.5 mb-3">
        {japaneseSubtitle}
      </p>

      {/* English Description */}
      <p className="relative z-10 text-xs font-medium text-slate-400 max-w-xs leading-relaxed">
        {description}
      </p>

      {/* Optional CTA Action */}
      {action && <div className="relative z-10 mt-5">{action}</div>}

      {/* Large Subtle Kanji Watermark (Bottom Right) */}
      <span
        aria-hidden="true"
        className="pointer-events-none select-none absolute -bottom-5 -right-2 text-[108px] font-black leading-none text-slate-100/80 tracking-tighter"
      >
        {kanjiWatermark}
      </span>
    </div>
  );
}
