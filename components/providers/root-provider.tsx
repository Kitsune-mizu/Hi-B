/**
 * Global providers shared by all application surfaces.
 * User and admin feature state stays inside their respective route segments.
 */
"use client";

import React from "react";
import { LazyMotion, domAnimation } from "motion/react";
import { AuthProvider } from "@/contexts/auth-context";
import { MaintenanceBanner } from "@/components/maintenance-banner";
import { SmoothScrollProvider } from "@/components/providers/smooth-scroll-provider";

interface RootProviderProps {
  children: React.ReactNode;
}

export function RootProvider({ children }: RootProviderProps) {
  return (
    <LazyMotion features={domAnimation} strict>
      <SmoothScrollProvider>
        <AuthProvider>
          <MaintenanceBanner />
          {children}
        </AuthProvider>
      </SmoothScrollProvider>
    </LazyMotion>
  );
}
