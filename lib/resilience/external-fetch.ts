import {
  CircuitBreakerOpenError,
  getCircuitBreaker,
  type CircuitBreakerOptions,
} from "@/lib/resilience/circuit-breaker";

export const DEFAULT_EXTERNAL_TIMEOUT_MS = 30_000;

export interface ExternalFetchOptions {
  timeoutMs?: number;
  maxAttempts?: number;
  baseDelayMs?: number;
  idempotent?: boolean;
  circuitBreakerName?: string;
  circuitBreakerOptions?: CircuitBreakerOptions;
  context?: string;
}

export class ExternalTimeoutError extends Error {
  readonly code = "EXTERNAL_TIMEOUT";
  readonly httpStatus = 504;

  constructor(timeoutMs: number, context?: string) {
    super(
      `${context ? `[${context}] ` : ""}External request timed out after ${timeoutMs}ms`,
    );
    this.name = "ExternalTimeoutError";
  }
}

const RETRYABLE_HTTP_STATUSES = new Set([429, 502, 503, 504]);

function isTimeoutOrAbortError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { name?: unknown; code?: unknown };
  return (
    err.name === "TimeoutError" ||
    err.name === "AbortError" ||
    err.code === "UND_ERR_CONNECT_TIMEOUT" ||
    err.code === "UND_ERR_HEADERS_TIMEOUT" ||
    err.code === "UND_ERR_BODY_TIMEOUT" ||
    err.code === "ETIMEDOUT"
  );
}

function isTransientTransportError(error: unknown): boolean {
  if (error instanceof ExternalTimeoutError) return true;
  if (isTimeoutOrAbortError(error)) return true;
  if (!error || typeof error !== "object") return false;
  const err = error as { name?: unknown; code?: unknown; message?: unknown };
  if (err.name === "TypeError" && typeof err.message === "string" && err.message.includes("fetch")) {
    return true;
  }
  const code = typeof err.code === "string" ? err.code.toUpperCase() : "";
  return (
    code === "ECONNRESET" ||
    code === "ECONNREFUSED" ||
    code === "ENOTFOUND" ||
    code === "EAI_AGAIN" ||
    code === "UND_ERR_SOCKET"
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function buildAttemptSignal(
  timeoutMs: number,
  callerSignal?: AbortSignal | null,
): { signal: AbortSignal; cleanup: () => void } {
  const timeoutSignal = AbortSignal.timeout(timeoutMs);

  if (!callerSignal) {
    return { signal: timeoutSignal, cleanup: () => {} };
  }

  if (typeof AbortSignal.any === "function") {
    return {
      signal: AbortSignal.any([callerSignal, timeoutSignal]),
      cleanup: () => {},
    };
  }

  const controller = new AbortController();
  const forwardAbort = () => controller.abort();
  if (callerSignal.aborted) controller.abort();
  else callerSignal.addEventListener("abort", forwardAbort, { once: true });
  timeoutSignal.addEventListener("abort", forwardAbort, { once: true });

  return {
    signal: controller.signal,
    cleanup: () => {
      callerSignal.removeEventListener("abort", forwardAbort);
      timeoutSignal.removeEventListener("abort", forwardAbort);
    },
  };
}

export async function fetchWithTimeoutAndRetry(
  url: string,
  init: RequestInit = {},
  options: ExternalFetchOptions = {},
): Promise<Response> {
  const timeoutMs = Math.max(100, options.timeoutMs ?? DEFAULT_EXTERNAL_TIMEOUT_MS);
  const idempotent = options.idempotent ?? false;
  const maxAttempts = idempotent ? Math.max(1, Math.min(options.maxAttempts ?? 3, 5)) : 1;
  const baseDelayMs = Math.max(50, options.baseDelayMs ?? 300);

  const breaker = options.circuitBreakerName
    ? getCircuitBreaker(options.circuitBreakerName, options.circuitBreakerOptions)
    : null;

  const runOnce = async (): Promise<Response> => {
    const { signal, cleanup } = buildAttemptSignal(timeoutMs, init.signal);
    try {
      const response = await fetch(url, {
        ...init,
        signal,
      });
      return response;
    } catch (error) {
      if (isTimeoutOrAbortError(error) && !init.signal?.aborted) {
        throw new ExternalTimeoutError(timeoutMs, options.context);
      }
      throw error;
    } finally {
      cleanup();
    }
  };

  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    if (breaker && !breaker.canExecute()) {
      throw new CircuitBreakerOpenError(breaker.name);
    }

    try {
      const response = await runOnce();

      if (RETRYABLE_HTTP_STATUSES.has(response.status)) {
        breaker?.recordFailure(new Error(`HTTP ${response.status}`));
        if (attempt < maxAttempts) {
          const delayMs = baseDelayMs * Math.pow(2, attempt - 1);
          await sleep(delayMs);
          continue;
        }
        return response;
      }

      if (response.status >= 500) {
        breaker?.recordFailure(new Error(`HTTP ${response.status}`));
      } else {
        breaker?.recordSuccess();
      }

      return response;
    } catch (error) {
      lastError = error;
      breaker?.recordFailure(error);

      if (attempt < maxAttempts && isTransientTransportError(error)) {
        const delayMs = baseDelayMs * Math.pow(2, attempt - 1);
        console.warn(
          `[${options.context || "external-fetch"}] Attempt ${attempt}/${maxAttempts} failed (${error instanceof Error ? error.message : "unknown"}); retrying in ${delayMs}ms`,
        );
        await sleep(delayMs);
        continue;
      }

      throw error;
    }
  }

  throw lastError;
}
