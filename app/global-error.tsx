"use client";

import { useEffect } from "react";
import { HibiErrorView } from "@/components/errors/hibi-error-view";
import { logClassifiedError } from "@/lib/errors/error-logger";
import "./globals.css";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    logClassifiedError(error, {
      context: "app:global-error-boundary",
      metadata: error.digest ? { digest: error.digest } : undefined,
    });
  }, [error]);

  return (
    <html lang="id">
      <body className="flex min-h-screen w-full items-center justify-center bg-white text-slate-950 antialiased">
        <HibiErrorView error={error} onRetry={reset} />
      </body>
    </html>
  );
}