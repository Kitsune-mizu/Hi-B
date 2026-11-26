import { HibiErrorView } from "@/components/errors/hibi-error-view";
import type { ErrorCategory, HibiErrorCode } from "@/lib/errors/error-classifier";

interface AuthErrorPageProps {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

function resolveAuthErrorPreset(reason?: string): {
  category: ErrorCategory;
  code: HibiErrorCode;
  httpStatus: number;
  title: string;
  message: string;
  showRetry: boolean;
  showLogin: boolean;
} {
  const normalized = (reason || "").toLowerCase();

  if (
    normalized === "service_unavailable" ||
    normalized === "network" ||
    normalized === "timeout"
  ) {
    return {
      category: "SUPABASE_ERROR",
      code: "AUTH_SERVICE_UNAVAILABLE",
      httpStatus: 503,
      title: "Service Temporarily Unavailable",
      message:
        "Authentication service is temporarily unavailable. Please try again in a moment.",
      showRetry: true,
      showLogin: false,
    };
  }

  if (
    normalized === "expired" ||
    normalized === "session_expired" ||
    normalized === "otp_expired"
  ) {
    return {
      category: "AUTH_ERROR",
      code: "SESSION_EXPIRED",
      httpStatus: 401,
      title: "Session Expired",
      message:
        "Your verification link or session has expired. Please sign in again to continue.",
      showRetry: false,
      showLogin: true,
    };
  }

  return {
    category: "AUTH_ERROR",
    code: "UNAUTHORIZED",
    httpStatus: 401,
    title: "Authentication Failed",
    message:
      "We could not complete your authentication request. Please sign in again or try again shortly.",
    showRetry: false,
    showLogin: true,
  };
}

export default async function AuthErrorPage({
  searchParams,
}: AuthErrorPageProps) {
  const resolvedParams = searchParams ? await searchParams : undefined;
  const rawReason = Array.isArray(resolvedParams?.reason)
    ? resolvedParams?.reason[0]
    : resolvedParams?.reason ??
      (Array.isArray(resolvedParams?.error)
        ? resolvedParams?.error[0]
        : resolvedParams?.error);

  const preset = resolveAuthErrorPreset(rawReason);

  return (
    <main className="flex min-h-screen w-full items-center justify-center bg-white text-slate-950">
      <HibiErrorView
        category={preset.category}
        code={preset.code}
        httpStatus={preset.httpStatus}
        title={preset.title}
        message={preset.message}
        showRetry={preset.showRetry}
        showLogin={preset.showLogin}
        loginHref="/auth/login"
      />
    </main>
  );
}