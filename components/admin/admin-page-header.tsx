"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { audiowide } from "@/lib/fonts";
import { m } from "motion/react";
import { CyberHudLines, HankoStamp } from "@/components/ui/neo-tokyo-accents";
import { useAdminDeviceLinkRequired } from "@/components/admin/admin-mode-context";
import { resolveAdminSectorForPath } from "@/lib/admin/admin-navigation";

const CYBER_EASE = [0.22, 1, 0.36, 1] as const;

export function AdminCornerTicks() {
  return (
    <>
      {/* Architectural Corner Framing Ticks */}
      <m.span
        aria-hidden="true"
        initial={{ opacity: 0, x: -4, y: -4 }}
        animate={{ opacity: 1, x: 0, y: 0 }}
        transition={{ duration: 0.4, delay: 0.14, ease: CYBER_EASE }}
        className="pointer-events-none absolute top-3 left-3 h-3 w-3 border-t border-l border-[#E10600]/80"
      />
      <m.span
        aria-hidden="true"
        initial={{ opacity: 0, x: 4, y: -4 }}
        animate={{ opacity: 1, x: 0, y: 0 }}
        transition={{ duration: 0.4, delay: 0.14, ease: CYBER_EASE }}
        className="pointer-events-none absolute top-3 right-3 h-3 w-3 border-t border-r border-slate-400/70"
      />
    </>
  );
}

export interface AdminPageHeaderProps {
  hudCode?: string;
  hudJapaneseTag: string;
  eyebrow: string;
  sectorNumber?: string;
  title: string;
  japaneseTitle: string;
  subtitle: ReactNode;
  statusLabel?: string;
  logLabel?: string;
  stampTopChar: string;
  stampBottomChar: string;
  stampSubLabel?: string;
  action?: ReactNode;
}

export function AdminPageHeader({
  hudCode,
  hudJapaneseTag,
  eyebrow,
  sectorNumber,
  title,
  japaneseTitle,
  subtitle,
  statusLabel,
  logLabel,
  stampTopChar,
  stampBottomChar,
  stampSubLabel,
  action,
}: AdminPageHeaderProps) {
  const pathname = usePathname();
  const deviceLinkRequired = useAdminDeviceLinkRequired();
  const autoSector = pathname
    ? resolveAdminSectorForPath(pathname, deviceLinkRequired)
    : null;

  const resolvedSectorNumber = autoSector?.sectorNumber ?? sectorNumber ?? "01";
  const resolvedHudCode = autoSector?.hudCode ?? hudCode ?? `SEC // SECTOR.${resolvedSectorNumber}`;
  const resolvedStampSubLabel =
    autoSector?.stampSubLabel ?? stampSubLabel ?? `SEC.${resolvedSectorNumber}`;

  return (
    <m.section
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: CYBER_EASE }}
      className="relative overflow-hidden rounded-[8px] border border-slate-200/90 bg-white/95 p-6 shadow-2xs"
    >
      <CyberHudLines code={resolvedHudCode} japaneseTag={hudJapaneseTag} hideBottomLeft hideVerticalRail />
      <m.span
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ duration: 0.55, ease: CYBER_EASE }}
        style={{ originX: 0 }}
        className="absolute -top-[0.5px] left-0 h-[3px] w-24 bg-[#E10600]"
      />
      <span className="absolute top-2.5 left-3 font-mono text-[10px] font-bold text-[#E10600]">+</span>
      <span className="absolute bottom-2 right-3 font-mono text-[10px] font-bold text-slate-400">+</span>

      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-2.5">
            <m.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.45, delay: 0.08, ease: CYBER_EASE }}
              style={{ originX: 0 }}
              className="h-0.5 w-8 bg-[#E10600]"
            />
            <span className="font-mono text-[10px] font-bold tracking-[0.25em] text-slate-400 uppercase">
              {eyebrow}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span
              className={`${audiowide.className} rounded-[6px] bg-[#FFE600] px-2.5 py-1 text-xs tracking-[0.2em] text-black leading-none`}
            >
              {resolvedSectorNumber}
            </span>
            <h1 className="font-heading text-2xl sm:text-3xl font-black uppercase tracking-tight text-slate-950 flex items-center">
              {title} <span className="text-[#E10600] mx-2 font-bold normal-case">/</span>
              <span className="normal-case text-xl sm:text-2xl font-bold text-slate-600">
                {japaneseTitle}
              </span>
            </h1>
          </div>
          <p className="text-[11px] font-mono text-slate-500 uppercase tracking-[0.18em] mt-2">
            {subtitle}
          </p>
        </div>

        <div className={action ? "flex items-center gap-4" : "hidden md:flex items-center gap-4"}>
          {(statusLabel || logLabel) && (
            <div className="hidden md:flex flex-col items-end gap-1">
              {statusLabel && (
                <div className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.24em] text-slate-400 uppercase">
                  <span className="h-1.5 w-1.5 bg-[#E10600] animate-pulse" />
                  <span>{statusLabel}</span>
                </div>
              )}
              {logLabel && (
                <span className="font-mono text-[9px] tracking-[0.2em] text-slate-400/80 uppercase">
                  {logLabel}
                </span>
              )}
            </div>
          )}
          <HankoStamp
            topChar={stampTopChar}
            bottomChar={stampBottomChar}
            subLabel={resolvedStampSubLabel}
            className={action ? "hidden md:inline-flex -rotate-3 bg-white/95" : "-rotate-3 bg-white/95"}
          />
          {action}
        </div>
      </div>
    </m.section>
  );
}
