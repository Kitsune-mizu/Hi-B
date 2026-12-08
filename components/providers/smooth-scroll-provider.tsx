"use client";

import { useEffect, useRef } from "react";
import { ReactLenis, type LenisRef } from "lenis/react";
import { cancelFrame, frame, useReducedMotion } from "motion/react";

interface SmoothScrollProviderProps {
  children: React.ReactNode;
}

export function SmoothScrollProvider({ children }: SmoothScrollProviderProps) {
  const lenisRef = useRef<LenisRef>(null);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (prefersReducedMotion) return;

    const ref = lenisRef;
    function update({ timestamp }: { timestamp: number }) {
      ref.current?.lenis?.raf(timestamp);
    }

    frame.setup(update, true);
    return () => {
      cancelFrame(update);
      ref.current?.lenis?.destroy();
    };
  }, [prefersReducedMotion]);

  if (prefersReducedMotion) {
    return <>{children}</>;
  }

  return (
    <ReactLenis
      ref={lenisRef}
      root
      options={{
        autoRaf: false,
        lerp: 0.1,
        duration: 1.05,
        smoothWheel: true,
        allowNestedScroll: true,
        prevent: (node) =>
          Boolean(
            node.closest(
              "[data-lenis-prevent], [role='dialog'], [data-radix-popper-content-wrapper]",
            ),
          ),
      }}
    >
      {children}
    </ReactLenis>
  );
}