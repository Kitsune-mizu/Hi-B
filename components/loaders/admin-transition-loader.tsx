"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { KanjiBounceLoader } from "@/components/loaders/kanji-bounce-loader";
import { CyberGridBackdrop } from "@/components/ui/neo-tokyo-accents";

export function AdminTransitionLoader() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [visible, setVisible] = useState(false);
  const visibleRef = useRef(false);
  const delayRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startRef = useRef<number>(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showLoader = () => {
    if (delayRef.current) clearTimeout(delayRef.current);
    if (timerRef.current) clearTimeout(timerRef.current);
    startRef.current = Date.now();
    delayRef.current = setTimeout(() => {
      delayRef.current = null;
      visibleRef.current = true;
      setVisible(true);
      timerRef.current = setTimeout(() => {
        visibleRef.current = false;
        setVisible(false);
      }, 5000);
    }, 120);
  };

  useEffect(() => {
    if (delayRef.current) {
      clearTimeout(delayRef.current);
      delayRef.current = null;
    }
    if (!visibleRef.current) return;
    const elapsed = Date.now() - startRef.current;
    const remaining = Math.max(320 - elapsed, 0);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      visibleRef.current = false;
      setVisible(false);
    }, remaining);
  }, [pathname, searchParams]);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const target = e.target as HTMLElement | null;
      if (!target) return;

      const anchor = target.closest("a[href]") as HTMLAnchorElement | null;
      if (anchor && anchor.target !== "_blank") {
        const url = new URL(anchor.href, window.location.origin);
        if (url.origin === window.location.origin && url.pathname !== pathname) {
          showLoader();
          return;
        }
      }

    };

    document.addEventListener("click", handleClick, true);
    return () => {
      document.removeEventListener("click", handleClick, true);
      if (delayRef.current) clearTimeout(delayRef.current);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [pathname]);

  if (!visible) return null;

  return (
    <div className="fixed inset-0 top-16 left-64 z-40 bg-white overflow-hidden flex items-center justify-center select-none">
      {/* Solid Grid & Dot Matrix Texture */}
      <CyberGridBackdrop dense className="opacity-90" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-45 [background-image:radial-gradient(#94a3b8_1px,transparent_1px)] [background-size:18px_18px]"
      />

      {/* Top Red Laser Accent & Corner Crosshairs */}
      <span aria-hidden="true" className="pointer-events-none absolute top-0 left-0 h-[2px] w-24 bg-[#E10600]" />
      <span aria-hidden="true" className="pointer-events-none absolute top-4 left-4 h-3 w-3 border-t border-l border-[#E10600]/80" />
      <span aria-hidden="true" className="pointer-events-none absolute top-4 right-4 h-3 w-3 border-t border-r border-slate-400/70" />
      <span aria-hidden="true" className="pointer-events-none absolute bottom-4 left-4 h-3 w-3 border-b border-l border-slate-400/70" />
      <span aria-hidden="true" className="pointer-events-none absolute bottom-4 right-4 h-3 w-3 border-b border-r border-[#E10600]/80" />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-5 right-8 flex items-center gap-2 font-mono text-[10px] tracking-[0.22em] text-slate-400 uppercase"
      >
        <span className="h-1.5 w-1.5 bg-[#E10600] animate-pulse" />
        <span>SYS {"//"} SYNCING</span>
      </div>

      {/* Center Bouncing Kanji Loader */}
      <div className="relative z-10 flex flex-col items-center">
        <KanjiBounceLoader />
      </div>
    </div>
  );
}