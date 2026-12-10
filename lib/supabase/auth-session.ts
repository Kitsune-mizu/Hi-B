import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { classifyError } from "@/lib/errors/error-classifier";
import { logClassifiedError } from "@/lib/errors/error-logger";

export async function getAuthenticatedUserSession() {
  // Keep Next.js request-time APIs (cookies) outside this catch.
  const supabase = await createClient();

  try {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError) {
      const classified = classifyError(authError);

      if (classified.isTransient) {
        logClassifiedError(authError, {
          context: "auth-session:getUser",
        });

        return {
          ok: false as const,
          reason: "service_unavailable" as const,
          error: classified.userMessage,
          code: classified.code,
        };
      }

      return {
        ok: false as const,
        reason: "unauthenticated" as const,
      };
    }

    if (!user) {
      return {
        ok: false as const,
        reason: "unauthenticated" as const,
      };
    }

    if (!user.email_confirmed_at) {
      return {
        ok: false as const,
        reason: "unverified" as const,
      };
    }

    return {
      ok: true as const,
      supabase,
      user,
    };
  } catch (error) {
    const classified = classifyError(error);

    if (classified.isTransient) {
      logClassifiedError(error, {
        context: "auth-session:exception",
      });

      return {
        ok: false as const,
        reason: "service_unavailable" as const,
        error: classified.userMessage,
        code: classified.code,
      };
    }

    logClassifiedError(error, {
      context: "auth-session:unexpected",
    });

    return {
      ok: false as const,
      reason: "unauthenticated" as const,
    };
  }
}

export async function requireUserApiSession() {
  const auth = await getAuthenticatedUserSession();

  if (!auth.ok) {
    if (auth.reason === "service_unavailable") {
      return {
        ok: false as const,
        response: NextResponse.json(
          {
            error: auth.error || "Service temporarily unavailable",
            code: auth.code,
            retryable: true,
          },
          { status: 503 },
        ),
      };
    }

    return {
      ok: false as const,
      response: NextResponse.json(
        {
          error:
            auth.reason === "unverified"
              ? "Please verify your email address"
              : "Unauthorized",
        },
        { status: 401 },
      ),
    };
  }

  return auth;
}
