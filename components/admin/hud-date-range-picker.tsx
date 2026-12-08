"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { audiowide } from "@/lib/fonts";
import { Button } from "@/components/ui/button";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  Check,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface HudDateRangePickerProps {
  from: string;
  to: string;
  onApply: (range: { from: string; to: string }) => void;
  defaultOpen?: boolean;
}

const MONTH_LABELS = [
  "JANUARY",
  "FEBRUARY",
  "MARCH",
  "APRIL",
  "MAY",
  "JUNE",
  "JULY",
  "AUGUST",
  "SEPTEMBER",
  "OCTOBER",
  "NOVEMBER",
  "DECEMBER",
];

const WEEKDAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

function toIsoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function fromIsoDate(iso: string): Date {
  const parts = iso.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    return new Date();
  }
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

function formatDisplayDate(iso: string): string {
  const d = fromIsoDate(iso);
  return d
    .toLocaleDateString("en-US", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    })
    .toUpperCase();
}

function countDaysInclusive(fromIso: string, toIso: string): number {
  const a = fromIsoDate(fromIso);
  const b = fromIsoDate(toIso);
  const diff = Math.abs(b.getTime() - a.getTime());
  return Math.round(diff / 86_400_000) + 1;
}

export function HudDateRangePicker({
  from,
  to,
  onApply,
  defaultOpen = false,
}: HudDateRangePickerProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [draftFrom, setDraftFrom] = useState<string>(from);
  const [draftTo, setDraftTo] = useState<string>(to);
  const [hoverDate, setHoverDate] = useState<string | null>(null);
  const [pickingEnd, setPickingEnd] = useState<boolean>(false);

  const initialView = useMemo(() => fromIsoDate(to || from), [from, to]);
  const [viewYear, setViewYear] = useState<number>(initialView.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(initialView.getMonth());

  const containerRef = useRef<HTMLDivElement>(null);
  const todayIso = useMemo(() => toIsoDate(new Date()), []);

  const [prevRange, setPrevRange] = useState<{ from: string; to: string }>({ from, to });
  if (prevRange.from !== from || prevRange.to !== to) {
    setPrevRange({ from, to });
    setDraftFrom(from);
    setDraftTo(to);
  }

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
        setPickingEnd(false);
        setHoverDate(null);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        setPickingEnd(false);
        setHoverDate(null);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const calendarCells = useMemo(() => {
    const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
    const startWeekday = firstDayOfMonth.getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

    const cells: Array<{
      iso: string;
      day: number;
      inCurrentMonth: boolean;
    }> = [];

    for (let i = startWeekday - 1; i >= 0; i--) {
      const dayNum = daysInPrevMonth - i;
      const d = new Date(viewYear, viewMonth - 1, dayNum);
      cells.push({ iso: toIsoDate(d), day: dayNum, inCurrentMonth: false });
    }

    for (let dayNum = 1; dayNum <= daysInMonth; dayNum++) {
      const d = new Date(viewYear, viewMonth, dayNum);
      cells.push({ iso: toIsoDate(d), day: dayNum, inCurrentMonth: true });
    }

    const remaining = 42 - cells.length;
    for (let dayNum = 1; dayNum <= remaining; dayNum++) {
      const d = new Date(viewYear, viewMonth + 1, dayNum);
      cells.push({ iso: toIsoDate(d), day: dayNum, inCurrentMonth: false });
    }

    return cells;
  }, [viewYear, viewMonth]);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleDayClick = (iso: string) => {
    if (!pickingEnd) {
      setDraftFrom(iso);
      setDraftTo(iso);
      setPickingEnd(true);
      setHoverDate(iso);
    } else {
      const [startIso, endIso] =
        iso < draftFrom ? [iso, draftFrom] : [draftFrom, iso];
      setDraftFrom(startIso);
      setDraftTo(endIso);
      setPickingEnd(false);
      setHoverDate(null);
    }
  };

  const applyQuickPreset = (daysBack: number | "month") => {
    const now = new Date();
    const endIso = toIsoDate(now);
    let startIso = endIso;

    if (daysBack === "month") {
      startIso = toIsoDate(new Date(now.getFullYear(), now.getMonth(), 1));
    } else {
      const start = new Date(now);
      start.setDate(now.getDate() - (daysBack - 1));
      startIso = toIsoDate(start);
    }

    setDraftFrom(startIso);
    setDraftTo(endIso);
    setPickingEnd(false);
    setHoverDate(null);
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
  };

  const handleConfirm = () => {
    const [finalFrom, finalTo] =
      draftFrom <= draftTo ? [draftFrom, draftTo] : [draftTo, draftFrom];
    onApply({ from: finalFrom, to: finalTo });
    setOpen(false);
    setPickingEnd(false);
    setHoverDate(null);
  };

  const activeRangeStart = useMemo(() => {
    if (pickingEnd && hoverDate) {
      return hoverDate < draftFrom ? hoverDate : draftFrom;
    }
    return draftFrom <= draftTo ? draftFrom : draftTo;
  }, [pickingEnd, hoverDate, draftFrom, draftTo]);

  const activeRangeEnd = useMemo(() => {
    if (pickingEnd && hoverDate) {
      return hoverDate < draftFrom ? draftFrom : hoverDate;
    }
    return draftFrom <= draftTo ? draftTo : draftFrom;
  }, [pickingEnd, hoverDate, draftFrom, draftTo]);

  const appliedDays = countDaysInclusive(from, to);
  const draftDays = countDaysInclusive(activeRangeStart, activeRangeEnd);

  return (
    <div ref={containerRef} className="relative">
      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => {
            const next = !prev;
            if (next) {
              const target = fromIsoDate(to || from);
              setViewYear(target.getFullYear());
              setViewMonth(target.getMonth());
            }
            return next;
          });
        }}
        className={cn(
          "h-9 inline-flex items-center gap-2.5 rounded-[6px] border px-3 font-mono text-[11px] font-bold transition-all",
          open
            ? "border-[#E10600] bg-white text-slate-900 shadow-xs"
            : "border-slate-200 bg-slate-50/80 text-slate-800 hover:border-slate-300 hover:bg-white",
        )}
      >
        <CalendarDays className="h-3.5 w-3.5 text-[#E10600] shrink-0" />
        <span>{formatDisplayDate(from)}</span>
        <ArrowRight className="h-3 w-3 text-slate-400 shrink-0" />
        <span>{formatDisplayDate(to)}</span>
        <span className="rounded-[4px] bg-slate-100 border border-slate-200 px-1.5 py-0.5 text-[9px] font-bold text-slate-600">
          {appliedDays}D
        </span>
      </button>

      {/* Popover Calendar Panel */}
      {open && (
        <div className="absolute left-0 top-full z-50 mt-2 w-[320px] sm:w-[348px] rounded-[8px] border border-slate-200 bg-white/98 shadow-xl backdrop-blur-md overflow-hidden">
          <span className="block h-[3px] w-full bg-[#E10600]" />

          {/* Top HUD Header */}
          <div className="bg-slate-50/90 border-b border-slate-200/80 px-4 py-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span
                  className={`${audiowide.className} rounded-[4px] bg-slate-100 border border-slate-200 px-1.5 py-0.5 text-[8px] text-slate-700`}
                >
                  CAL.HUD
                </span>
                <span className="font-mono text-[10px] font-black uppercase tracking-wider text-slate-700">
                  {pickingEnd ? "PILIH TANGGAL AKHIR" : "PILIH RENTANG TANGGAL"}
                </span>
              </div>
              <span className="rounded-[4px] bg-slate-100 border border-slate-200 px-1.5 py-0.5 font-mono text-[9px] font-bold text-slate-600">
                {draftDays} HARI
              </span>
            </div>

            {/* Selected Start / End Readout Boxes */}
            <div className="grid grid-cols-2 gap-2">
              <div
                className={cn(
                  "rounded-[6px] border px-2.5 py-1.5 transition-colors",
                  !pickingEnd
                    ? "border-slate-300 bg-white"
                    : "border-slate-200 bg-slate-50",
                )}
              >
                <div className="font-mono text-[8px] font-bold uppercase tracking-wider text-slate-400">
                  DARI TANGGAL
                </div>
                <div className="font-mono text-[11px] font-black text-slate-800 mt-0.5">
                  {formatDisplayDate(activeRangeStart)}
                </div>
              </div>

              <div
                className={cn(
                  "rounded-[6px] border px-2.5 py-1.5 transition-colors",
                  pickingEnd
                    ? "border-[#E10600]/60 bg-red-50/30"
                    : "border-slate-200 bg-white",
                )}
              >
                <div className="font-mono text-[8px] font-bold uppercase tracking-wider text-slate-400">
                  SAMPAI TANGGAL
                </div>
                <div className="font-mono text-[11px] font-black text-slate-800 mt-0.5">
                  {formatDisplayDate(activeRangeEnd)}
                </div>
              </div>
            </div>
          </div>

          {/* Month Navigation */}
          <div className="flex items-center justify-between px-4 pt-3.5 pb-2">
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="Previous month"
              className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] border border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100 transition-colors"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>

            <div className="text-center">
              <span
                className={`${audiowide.className} text-xs tracking-wider text-slate-800`}
              >
                {MONTH_LABELS[viewMonth]} {viewYear}
              </span>
            </div>

            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="Next month"
              className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] border border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100 transition-colors"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Calendar Grid */}
          <div className="px-4 pb-3">
            <div className="grid grid-cols-7 gap-1 mb-1.5">
              {WEEKDAYS.map((day) => (
                <div
                  key={day}
                  className="text-center font-mono text-[9px] font-bold uppercase tracking-wider text-slate-400 py-1"
                >
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {calendarCells.map((cell) => {
                const isStart = cell.iso === activeRangeStart;
                const isEnd = cell.iso === activeRangeEnd;
                const isEdge = isStart || isEnd;
                const isInRange =
                  cell.iso > activeRangeStart && cell.iso < activeRangeEnd;
                const isToday = cell.iso === todayIso;

                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => handleDayClick(cell.iso)}
                    onMouseEnter={() => {
                      if (pickingEnd) setHoverDate(cell.iso);
                    }}
                    className={cn(
                      "relative h-8 w-full rounded-[4px] font-mono text-[11px] transition-all flex items-center justify-center",
                      !cell.inCurrentMonth && !isEdge && !isInRange && "text-slate-300",
                      cell.inCurrentMonth &&
                        !isEdge &&
                        !isInRange &&
                        "text-slate-700 font-bold hover:bg-slate-100 hover:text-slate-950",
                      isInRange &&
                        "bg-red-50/90 text-slate-900 font-bold border border-red-200/60",
                      isEdge &&
                        "bg-slate-700 text-white font-black shadow-2xs ring-1 ring-[#E10600]",
                    )}
                  >
                    <span>{cell.day}</span>
                    {isToday && (
                      <span
                        className={cn(
                          "absolute bottom-1 h-1 w-1 rounded-full",
                          isEdge ? "bg-[#FFE600]" : "bg-[#E10600]",
                        )}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick Range Chips */}
          <div className="border-t border-slate-100 bg-slate-50/60 px-4 py-2.5 flex flex-wrap items-center gap-1.5">
            <span className="font-mono text-[9px] font-bold uppercase text-slate-400 mr-1">
              QUICK:
            </span>
            {[
              { label: "7D", action: () => applyQuickPreset(7) },
              { label: "14D", action: () => applyQuickPreset(14) },
              { label: "30D", action: () => applyQuickPreset(30) },
              { label: "MTD", action: () => applyQuickPreset("month") },
            ].map((q) => (
              <button
                key={q.label}
                type="button"
                onClick={q.action}
                className="rounded-[4px] border border-slate-200 bg-white px-2 py-0.5 font-mono text-[9px] font-bold uppercase text-slate-600 hover:border-slate-400 hover:text-slate-900 transition-colors"
              >
                {q.label}
              </button>
            ))}
          </div>

          {/* Footer Action Bar */}
          <div className="border-t border-slate-200/80 bg-white px-4 py-2.5 flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setDraftFrom(from);
                setDraftTo(to);
                setPickingEnd(false);
                setHoverDate(null);
                setOpen(false);
              }}
              className="h-7 rounded-[6px] border-slate-200 bg-white px-2.5 font-mono text-[10px] font-bold uppercase text-slate-600 hover:bg-slate-100 shadow-none"
            >
              BATAL
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleConfirm}
              className="h-7 rounded-[6px] bg-slate-700 px-3 font-mono text-[10px] font-bold uppercase tracking-wider text-white hover:bg-[#E10600] transition-colors shadow-none inline-flex items-center gap-1.5"
            >
              <Check className="h-3 w-3" />
              <span>APPLY</span>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}