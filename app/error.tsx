"use client";

import { useEffect } from "react";
import { HibiErrorView } from "@/components/errors/hibi-error-view";
import { logClassifiedError } from "@/lib/errors/error-logger";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    logClassifiedError(error, {
      context: "app:error-boundary",
      metadata: error.digest ? { digest: error.digest } : undefined,
    });
  }, [error]);

  return (
    <main className="flex min-h-screen w-full items-center justify-center bg-white text-slate-950">
      <HibiErrorView error={error} onRetry={reset} />
    </main>
  );
}