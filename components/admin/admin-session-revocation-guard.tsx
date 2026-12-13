"use client";

import { useEffect } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";

const SESSION_CHECK_INTERVAL_MS = 4_000;

type AdminSessionGuardMode = "linked-device" | "auth-session";

export function AdminSessionRevocationGuard({
  mode,
}: {
  mode: AdminSessionGuardMode;
}) {
  useEffect(() => {
    let stopped = false;
    let revocationHandled = false;
    let checkInFlight = false;
    let redirectTimer: number | undefined;

    const handleInvalidSession = async () => {
      if (revocationHandled || stopped) return;
      revocationHandled = true;

      const isLinkedDevice = mode === "linked-device";
      toast.error(
        isLinkedDevice
          ? "Akses Linked Admin telah dipindahkan ke browser lain. Anda akan diarahkan ke halaman login."
          : "Sesi admin ini telah dicabut. Anda akan diarahkan ke halaman login.",
        { duration: 1_600 },
      );

      try {
        const supabase = createClient();
        await supabase.auth.signOut({ scope: "local" });
      } catch {
        // Redirect still prevents the invalid browser from remaining in the admin UI.
      }

      redirectTimer = window.setTimeout(() => {
        window.location.replace(
          isLinkedDevice
            ? "/panel/login?error=device_session_required"
            : "/panel/login?error=session_revoked",
        );
      }, 900);
    };

    const checkSession = async () => {
      if (stopped || revocationHandled || checkInFlight) return;
      checkInFlight = true;

      try {
        const response = await fetch("/api/admin/session-status", {
          method: "GET",
          cache: "no-store",
          credentials: "same-origin",
          headers: { Accept: "application/json" },
        });

        if (response.status === 401 || response.status === 403) {
          await handleInvalidSession();
        }
      } catch {
        // Temporary network failures must not sign the administrator out.
      } finally {
        checkInFlight = false;
      }
    };

    void checkSession();

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void checkSession();
      }
    }, SESSION_CHECK_INTERVAL_MS);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void checkSession();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      stopped = true;
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (redirectTimer !== undefined) window.clearTimeout(redirectTimer);
    };
  }, [mode]);

  return null;
}
