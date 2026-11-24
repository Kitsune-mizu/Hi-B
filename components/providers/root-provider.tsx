/**
 * Root Provider
 * Wraps the entire application with context providers, LazyMotion, and Lenis smooth scroll
 */

"use client";

import React from "react";
import { LazyMotion, domAnimation } from "motion/react";
import { AuthProvider } from "@/contexts/auth-context";
import { CartProvider } from "@/contexts/cart-context";
import { NotificationProvider } from "@/contexts/notification-context";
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
          <CartProvider>
            <NotificationProvider>
              <MaintenanceBanner />
              {children}
            </NotificationProvider>
          </CartProvider>
        </AuthProvider>
      </SmoothScrollProvider>
    </LazyMotion>
  );
}
