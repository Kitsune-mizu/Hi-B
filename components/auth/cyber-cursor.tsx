"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { m, useMotionValue, useSpring } from "motion/react";

interface CyberCursorProps {
  variant?: "light" | "dark";
}

export function CyberCursor({ variant }: CyberCursorProps) {
  const pathname = usePathname();
  const resolvedVariant =
    variant ?? (pathname?.startsWith("/panel/login") ? "dark" : "light");
  const [isVisible, setIsVisible] = useState(false);
  const [isInteractive, setIsInteractive] = useState(false);
  const visibleRef = useRef(false);
  const interactiveRef = useRef(false);

  const cursorX = useMotionValue(-100);
  const cursorY = useMotionValue(-100);

  const ringX = useSpring(cursorX, { damping: 28, stiffness: 360, mass: 0.4 });
  const ringY = useSpring(cursorY, { damping: 28, stiffness: 360, mass: 0.4 });

  const dotX = useSpring(cursorX, { damping: 38, stiffness: 750, mass: 0.15 });
  const dotY = useSpring(cursorY, { damping: 38, stiffness: 750, mass: 0.15 });

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const supportsFineHover = window.matchMedia("(hover: hover) and (pointer: fine)");
    if (reducedMotion.matches || !supportsFineHover.matches) return;

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;

      cursorX.set(e.clientX);
      cursorY.set(e.clientY);

      if (!visibleRef.current) {
        visibleRef.current = true;
        setIsVisible(true);
      }

      const target = e.target as HTMLElement | null;
      const hoverInteractive = Boolean(
        target?.closest("a, button, input, select, textarea, label, [role='button'], [data-cursor='interactive']"),
      );

      if (hoverInteractive !== interactiveRef.current) {
        interactiveRef.current = hoverInteractive;
        setIsInteractive(hoverInteractive);
      }
    };

    const handlePointerLeave = () => {
      visibleRef.current = false;
      setIsVisible(false);
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    document.documentElement.addEventListener("mouseleave", handlePointerLeave);

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      document.documentElement.removeEventListener("mouseleave", handlePointerLeave);
    };
  }, [cursorX, cursorY]);

  if (!isVisible) return null;

  const ringBorderClass = isInteractive
    ? "border-[#E10600]/85"
    : resolvedVariant === "dark"
      ? "border-white/35"
      : "border-black/30";

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[9999]">
      {/* Smooth Trailing Cyber Ring */}
      <m.div
        style={{ x: ringX, y: ringY }}
        animate={{ scale: isInteractive ? 1.45 : 1, opacity: 1 }}
        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        className="fixed top-0 left-0"
      >
        <div
          className={`-translate-x-1/2 -translate-y-1/2 h-7 w-7 rounded-full border transition-colors duration-200 ${ringBorderClass}`}
        />
      </m.div>

      {/* Crisp Red Center Node */}
      <m.div
        style={{ x: dotX, y: dotY }}
        animate={{ scale: isInteractive ? 0.7 : 1 }}
        transition={{ duration: 0.15 }}
        className="fixed top-0 left-0"
      >
        <div className="-translate-x-1/2 -translate-y-1/2 h-1.5 w-1.5 rounded-full bg-[#E10600]" />
      </m.div>
    </div>
  );
}