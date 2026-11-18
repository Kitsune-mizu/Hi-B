// Email verification polling hook
// Usage: Use this hook in components that need to check verification status
"use client";

import { useState, useEffect, useCallback } from "react";
import { checkVerificationStatus } from "@/app/actions/auth-actions";

export interface UseEmailVerificationOptions {
  email?: string;
  pollInterval?: number; // milliseconds, default 5000
  maxDuration?: number; // milliseconds, default 300000 (5 minutes)
  onVerified?: () => void;
  onExpired?: () => void;
  autoStart?: boolean;
}

export interface UseEmailVerificationState {
  status: "idle" | "polling" | "verified" | "expired" | "failed";
  isPolling: boolean;
  timeRemaining: number; // seconds
  pollCount: number;
  error?: string;
  startPolling: () => void;
  stopPolling: () => void;
}

/**
 * Hook for managing email verification polling
 * Automatically polls for email verification status and provides callbacks
 */
export function useEmailVerification(
  options: UseEmailVerificationOptions = {}
): UseEmailVerificationState {
  const {
    email,
    pollInterval = 5000,
    maxDuration = 300000, // 5 minutes
    onVerified,
    onExpired,
    autoStart = false,
  } = options;

  const [status, setStatus] = useState<"idle" | "polling" | "verified" | "expired" | "failed">("idle");
  const [isPolling, setIsPolling] = useState(autoStart && !!email);
  const [timeRemaining, setTimeRemaining] = useState(maxDuration / 1000); // convert to seconds
  const [pollCount, setPollCount] = useState(0);
  const [error, setError] = useState<string>();

  const startPolling = useCallback(() => {
    if (!email) {
      setError("Email is required to start polling");
      setStatus("failed");
      return;
    }
    setIsPolling(true);
    setStatus("polling");
    setPollCount(0);
    setTimeRemaining(maxDuration / 1000);
  }, [email, maxDuration]);

  const stopPolling = useCallback(() => {
    setIsPolling(false);
    setStatus("idle");
  }, []);

  // Main polling effect
  useEffect(() => {
    if (!isPolling || !email) return;

    let pollTimer: NodeJS.Timeout;
    let timeoutTimer: NodeJS.Timeout;

    const poll = async () => {
      try {
        setPollCount((prev) => prev + 1);
        const result = await checkVerificationStatus(email);

        if (result.verified) {
          setStatus("verified");
          setIsPolling(false);
          onVerified?.();
          clearTimeout(timeoutTimer);
          return;
        }

        if (result.error) {
          setError(result.error);
        }
      } catch (err) {
        console.error("Polling error:", err);
        setError("Polling error occurred");
      }
    };

    // Set up polling
    poll(); // Poll immediately on start
    pollTimer = setInterval(poll, pollInterval);

    // Set up timeout
    timeoutTimer = setTimeout(() => {
      setStatus("expired");
      setIsPolling(false);
      onExpired?.();
      clearInterval(pollTimer);
    }, maxDuration);

    // Update countdown
    const countdownTimer = setInterval(() => {
      setTimeRemaining((prev) => {
        if (prev <= 0) {
          clearInterval(countdownTimer);
          return 0;
        }
        return prev - pollInterval / 1000;
      });
    }, pollInterval);

    return () => {
      clearInterval(pollTimer);
      clearInterval(countdownTimer);
      clearTimeout(timeoutTimer);
    };
  }, [isPolling, email, pollInterval, maxDuration, onVerified, onExpired]);

  return {
    status,
    isPolling,
    timeRemaining,
    pollCount,
    error,
    startPolling,
    stopPolling,
  };
}
