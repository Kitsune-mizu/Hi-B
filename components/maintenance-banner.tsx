"use client";

import { useState, useRef, useEffect } from "react";
import { AlertTriangle, X } from "lucide-react";

export function MaintenanceBanner() {
  const [isOpen, setIsOpen] = useState(true);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const dragRef = useRef<HTMLDivElement>(null);

  const handleMouseDown = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest("button")) return;
    e.preventDefault();

    setIsDragging(true);
    setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y });
  };

  useEffect(() => {
    if (!isDragging) return;

    const handleWindowMouseMove = (e: MouseEvent) => {
      setPosition({
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y,
      });
    };

    const handleWindowMouseUp = () => {
      setIsDragging(false);
    };

    window.addEventListener("mousemove", handleWindowMouseMove);
    window.addEventListener("mouseup", handleWindowMouseUp);

    return () => {
      window.removeEventListener("mousemove", handleWindowMouseMove);
      window.removeEventListener("mouseup", handleWindowMouseUp);
    };
  }, [isDragging, dragStart]);

  if (!isOpen) return null;

  return (
    <div
      ref={dragRef}
      onMouseDown={handleMouseDown}
      className={`fixed z-50 transition-transform duration-75 select-none ${
        isDragging ? "cursor-grabbing" : "cursor-grab"
      }`}
      style={{
        transform: `translate(${position.x}px, ${position.y}px)`,
        bottom: "24px",
        right: "24px",
      }}
    >
      {/* Neo-Tokyo Light Surface Container */}
      <div
        role="status"
        className="relative w-[calc(100vw-3rem)] max-w-sm overflow-hidden rounded-2xl border border-slate-200/80 bg-white/95 text-slate-900 shadow-[0_12px_36px_-12px_rgba(15,23,42,0.18)] backdrop-blur-md"
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={() => setIsOpen(false)}
          aria-label="Close maintenance notice"
          className="absolute top-3 right-3 z-20 rounded-full p-1.5 text-slate-400 transition-colors duration-200 hover:bg-red-50 hover:text-red-600"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        {/* Main Content */}
        <div className="relative px-6 pt-6 pb-5 text-center">
          {/* Top Neo-Tokyo Accent Bar */}
          <div className="mb-2.5 flex items-center justify-center gap-2.5 font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">
            <span className="h-0.5 w-6 rounded-full bg-red-600" aria-hidden="true" />
            <span>{"NOTICE // \u8b66\u544a"}</span>
            <span className="h-0.5 w-6 rounded-full bg-red-600" aria-hidden="true" />
          </div>

          {/* Bilingual Header with Compact Icon */}
          <div className="relative z-10 flex flex-wrap items-center justify-center gap-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-red-200/80 bg-red-50/70 text-red-600">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <h2 className="font-heading flex flex-wrap items-center justify-center gap-x-2 text-base font-black tracking-tight text-slate-950">
              <span>Maintenance</span>
              <span className="font-bold text-red-600" aria-hidden="true">
                /
              </span>
              <span className="text-sm font-bold tracking-widest text-slate-400">
                {"\u8b66\u544a"}
              </span>
            </h2>
          </div>

          {/* Subtitle & Prototype Flag */}
          <p className="relative z-10 mt-2 text-xs leading-relaxed text-slate-600 antialiased">
            {"\u3053\u308c\u306f\u30d7\u30ed\u30c8\u30bf\u30a4\u30d7\u3067\u3059"}
          </p>
          <p className="relative z-10 mt-1 font-mono text-[10px] font-semibold tracking-wider text-slate-400">
            SYS.PROTOTYPE_MODE = TRUE
          </p>

          {/* Subtle Kanji Watermark */}
          <span
            aria-hidden="true"
            className="pointer-events-none select-none absolute -bottom-3 right-3 text-[80px] font-black leading-none text-slate-100/90 tracking-tighter"
          >
            {"\u8b66"}
          </span>
        </div>

        {/* Footer / Drag Hint */}
        <div className="relative z-10 flex items-center justify-between border-t border-slate-100 bg-slate-50/80 px-5 py-2.5 font-mono text-[10px] font-semibold uppercase tracking-widest text-slate-400">
          <span className="flex items-center gap-1.5">
            <span
              className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-600"
              aria-hidden="true"
            />
            Drag to move
          </span>
          <span className="text-slate-400/80">UI_STS: ACTIVE</span>
        </div>
      </div>
    </div>
  );
}
