"use client";

import { useEffect } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";

const SESSION_CHECK_INTERVAL_MS = 4_000;

export function AdminSessionRevocationGuard() {
  useEffect(() => {
    let stopped = false;
    let revocationHandled = false;
    let checkInFlight = false;
    let redirectTimer: number | undefined;

    const handleRevokedSession = async () => {
      if (revocationHandled || stopped) return;
      revocationHandled = true;

      toast.error(
        "Sesi admin ini telah dicabut. Anda akan diarahkan ke halaman login.",
        { duration: 1_400 },
      );

      try {
        const supabase = createClient();
        await supabase.auth.signOut({ scope: "local" });
      } catch {
        // Redirect still prevents the revoked browser from remaining in the admin UI.
      }

      redirectTimer = window.setTimeout(() => {
        window.location.replace("/panel/login?error=session_revoked");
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
          await handleRevokedSession();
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
  }, []);

  return null;
}
