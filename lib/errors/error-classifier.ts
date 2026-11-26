export type ErrorCategory =
  | "NETWORK_ERROR"
  | "SUPABASE_ERROR"
  | "AUTH_ERROR"
  | "APPLICATION_ERROR";

export type HibiErrorCode =
  // Network Errors
  | "CONNECTION_REFUSED"
  | "DNS_LOOKUP_FAILED"
  | "REQUEST_TIMEOUT"
  | "NETWORK_UNREACHABLE"
  | "FETCH_FAILED"
  // Supabase Errors
  | "SUPABASE_AUTH_RETRYABLE"
  | "SUPABASE_UNAVAILABLE"
  | "SUPABASE_REST_ERROR"
  | "DATABASE_CONNECTION_ERROR"
  // Authentication Errors
  | "SESSION_EXPIRED"
  | "UNAUTHENTICATED"
  | "UNAUTHORIZED"
  | "EMAIL_UNVERIFIED"
  | "AUTH_SERVICE_UNAVAILABLE"
  // Application Errors
  | "NOT_FOUND"
  | "PERMISSION_DENIED"
  | "VALIDATION_ERROR"
  | "INVALID_RESPONSE"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "UNEXPECTED_SERVER_ERROR";

export interface ClassifiedError {
  category: ErrorCategory;
  code: HibiErrorCode;
  httpStatus: number;
  title: string;
  userMessage: string;
  isTransient: boolean;
  isRetryable: boolean;
  requiresLogin: boolean;
  rawCode?: string;
}

interface ExtractedSignals {
  names: string[];
  messages: string[];
  codes: string[];
  statuses: number[];
  isAuthRetryable: boolean;
  isAuthError: boolean;
}

const NETWORK_CODES = new Set([
  "ECONNREFUSED",
  "ENOTFOUND",
  "EAI_AGAIN",
  "ETIMEDOUT",
  "ECONNRESET",
  "ECONNABORTED",
  "ENETUNREACH",
  "EHOSTUNREACH",
  "EPIPE",
  "UND_ERR_CONNECT_TIMEOUT",
  "UND_ERR_HEADERS_TIMEOUT",
  "UND_ERR_BODY_TIMEOUT",
  "UND_ERR_SOCKET",
  "UND_ERR_ABORTED",
]);

const DB_CONNECTION_CODES = new Set([
  "08000",
  "08001",
  "08003",
  "08004",
  "08006",
  "08007",
  "08P01",
  "57P01",
  "57P02",
  "57P03",
  "53300",
]);

const UPSTREAM_UNAVAILABLE_STATUSES = new Set([502, 503, 504, 520, 521, 522, 523, 524]);

function extractSignals(error: unknown): ExtractedSignals {
  const signals: ExtractedSignals = {
    names: [],
    messages: [],
    codes: [],
    statuses: [],
    isAuthRetryable: false,
    isAuthError: false,
  };

  const visited = new Set<unknown>();
  let current: unknown = error;
  let depth = 0;

  while (current !== null && current !== undefined && depth < 6) {
    if (typeof current === "object") {
      if (visited.has(current)) break;
      visited.add(current);
    }

    if (typeof current === "string") {
      signals.messages.push(current);
      break;
    }

    if (typeof current === "object") {
      const obj = current as Record<string, unknown>;

      if (typeof obj.name === "string" && obj.name) {
        signals.names.push(obj.name);
        if (obj.name === "AuthRetryableFetchError") {
          signals.isAuthRetryable = true;
          signals.isAuthError = true;
        } else if (obj.name.startsWith("Auth")) {
          signals.isAuthError = true;
        }
      }

      if (obj.__isAuthError === true) {
        signals.isAuthError = true;
      }

      if (typeof obj.message === "string" && obj.message) {
        signals.messages.push(obj.message);
      }

      if (typeof obj.details === "string" && obj.details) {
        signals.messages.push(obj.details);
      }

      if (typeof obj.code === "string" && obj.code) {
        signals.codes.push(obj.code.toUpperCase());
      } else if (typeof obj.errno === "string" && obj.errno) {
        signals.codes.push(obj.errno.toUpperCase());
      }

      if (typeof obj.status === "number" && Number.isFinite(obj.status)) {
        signals.statuses.push(obj.status);
      } else if (typeof obj.statusCode === "number" && Number.isFinite(obj.statusCode)) {
        signals.statuses.push(obj.statusCode);
      }

      if (obj.cause !== undefined) {
        current = obj.cause;
        depth += 1;
        continue;
      }
      if (obj.error !== undefined && typeof obj.error === "object") {
        current = obj.error;
        depth += 1;
        continue;
      }
    }

    break;
  }

  return signals;
}

export function classifyError(error: unknown): ClassifiedError {
  const signals = extractSignals(error);
  const combinedMessage = signals.messages.join(" | ").toLowerCase();
  const primaryRawCode = signals.codes[0];

  // 1. Supabase AuthRetryableFetchError
  if (
    signals.isAuthRetryable ||
    signals.names.includes("AuthRetryableFetchError")
  ) {
    return {
      category: "SUPABASE_ERROR",
      code: "SUPABASE_AUTH_RETRYABLE",
      httpStatus: 503,
      title: "Service Temporarily Unavailable",
      userMessage:
        "Authentication service is temporarily unavailable. Please try again in a moment.",
      isTransient: true,
      isRetryable: true,
      requiresLogin: false,
      rawCode: primaryRawCode || "AUTH_RETRYABLE_FETCH",
    };
  }

  // 2. Network Errors (ECONNREFUSED, DNS, Timeout, fetch failed, Failed to fetch)
  const matchedNetworkCode = signals.codes.find((c) => NETWORK_CODES.has(c));
  const isTimeout =
    matchedNetworkCode === "ETIMEDOUT" ||
    matchedNetworkCode === "UND_ERR_CONNECT_TIMEOUT" ||
    matchedNetworkCode === "UND_ERR_HEADERS_TIMEOUT" ||
    matchedNetworkCode === "UND_ERR_BODY_TIMEOUT" ||
    signals.names.includes("TimeoutError") ||
    signals.names.includes("AbortError") ||
    combinedMessage.includes("timeout") ||
    combinedMessage.includes("timed out") ||
    combinedMessage.includes("the operation was aborted");

  if (isTimeout) {
    return {
      category: "NETWORK_ERROR",
      code: "REQUEST_TIMEOUT",
      httpStatus: 504,
      title: "Connection Interrupted",
      userMessage:
        "Unable to reach the server. Please check your connection or try again shortly.",
      isTransient: true,
      isRetryable: true,
      requiresLogin: false,
      rawCode: matchedNetworkCode || "ETIMEDOUT",
    };
  }

  if (matchedNetworkCode === "ECONNREFUSED" || combinedMessage.includes("econnrefused")) {
    return {
      category: "NETWORK_ERROR",
      code: "CONNECTION_REFUSED",
      httpStatus: 503,
      title: "Connection Interrupted",
      userMessage:
        "Unable to reach the server. Please check your connection or try again shortly.",
      isTransient: true,
      isRetryable: true,
      requiresLogin: false,
      rawCode: "ECONNREFUSED",
    };
  }

  if (
    matchedNetworkCode === "ENOTFOUND" ||
    matchedNetworkCode === "EAI_AGAIN" ||
    combinedMessage.includes("getaddrinfo") ||
    combinedMessage.includes("enotfound")
  ) {
    return {
      category: "NETWORK_ERROR",
      code: "DNS_LOOKUP_FAILED",
      httpStatus: 503,
      title: "Connection Interrupted",
      userMessage:
        "Unable to reach the server. Please check your connection or try again shortly.",
      isTransient: true,
      isRetryable: true,
      requiresLogin: false,
      rawCode: matchedNetworkCode || "ENOTFOUND",
    };
  }

  if (
    matchedNetworkCode ||
    combinedMessage.includes("fetch failed") ||
    combinedMessage.includes("failed to fetch") ||
    combinedMessage.includes("networkerror") ||
    combinedMessage.includes("network request failed") ||
    combinedMessage.includes("network is unreachable") ||
    combinedMessage.includes("socket hang up") ||
    combinedMessage.includes("load failed")
  ) {
    return {
      category: "NETWORK_ERROR",
      code: "FETCH_FAILED",
      httpStatus: 503,
      title: "Connection Interrupted",
      userMessage:
        "Unable to reach the server. Please check your connection or try again shortly.",
      isTransient: true,
      isRetryable: true,
      requiresLogin: false,
      rawCode: matchedNetworkCode || "FETCH_FAILED",
    };
  }

  // 3. Supabase & Database Connection Errors
  const matchedDbConnCode = signals.codes.find((c) => DB_CONNECTION_CODES.has(c));
  if (
    matchedDbConnCode ||
    combinedMessage.includes("database error querying schema") ||
    combinedMessage.includes("connection terminated unexpectedly") ||
    combinedMessage.includes("remaining connection slots are reserved")
  ) {
    return {
      category: "SUPABASE_ERROR",
      code: "DATABASE_CONNECTION_ERROR",
      httpStatus: 503,
      title: "Service Temporarily Unavailable",
      userMessage:
        "Our service is experiencing a temporary disruption. Please try again shortly.",
      isTransient: true,
      isRetryable: true,
      requiresLogin: false,
      rawCode: matchedDbConnCode || "DB_CONN_ERROR",
    };
  }

  const matchedUpstreamStatus = signals.statuses.find((s) =>
    UPSTREAM_UNAVAILABLE_STATUSES.has(s),
  );
  if (matchedUpstreamStatus) {
    return {
      category: "SUPABASE_ERROR",
      code: "SUPABASE_UNAVAILABLE",
      httpStatus: 503,
      title: "Service Temporarily Unavailable",
      userMessage:
        "Our service is experiencing a temporary disruption. Please try again shortly.",
      isTransient: true,
      isRetryable: true,
      requiresLogin: false,
      rawCode: `HTTP_${matchedUpstreamStatus}`,
    };
  }

  // 4. Authentication Errors
  if (
    combinedMessage.includes("invalid refresh token") ||
    combinedMessage.includes("refresh token not found") ||
    combinedMessage.includes("jwt expired") ||
    combinedMessage.includes("token is expired") ||
    combinedMessage.includes("session_not_found") ||
    combinedMessage.includes("session from session_id claim in jwt does not exist") ||
    primaryRawCode === "SESSION_EXPIRED"
  ) {
    return {
      category: "AUTH_ERROR",
      code: "SESSION_EXPIRED",
      httpStatus: 401,
      title: "Session Expired",
      userMessage: "Your session has expired. Please sign in again to continue.",
      isTransient: false,
      isRetryable: false,
      requiresLogin: true,
      rawCode: primaryRawCode || "SESSION_EXPIRED",
    };
  }

  if (
    combinedMessage.includes("email not confirmed") ||
    primaryRawCode === "EMAIL_UNVERIFIED"
  ) {
    return {
      category: "AUTH_ERROR",
      code: "EMAIL_UNVERIFIED",
      httpStatus: 403,
      title: "Email Verification Required",
      userMessage:
        "Your account has not been verified yet. Please check your inbox for the verification link.",
      isTransient: false,
      isRetryable: false,
      requiresLogin: false,
      rawCode: primaryRawCode || "EMAIL_UNVERIFIED",
    };
  }

  if (
    combinedMessage.includes("auth session missing") ||
    combinedMessage.includes("user not authenticated") ||
    combinedMessage.includes("not authenticated") ||
    primaryRawCode === "UNAUTHENTICATED" ||
    (signals.isAuthError && signals.statuses.includes(401))
  ) {
    return {
      category: "AUTH_ERROR",
      code: "UNAUTHENTICATED",
      httpStatus: 401,
      title: "Session Expired",
      userMessage: "Your session has expired. Please sign in again to continue.",
      isTransient: false,
      isRetryable: false,
      requiresLogin: true,
      rawCode: primaryRawCode || "UNAUTHENTICATED",
    };
  }

  if (
    combinedMessage.includes("invalid login credentials") ||
    primaryRawCode === "UNAUTHORIZED"
  ) {
    return {
      category: "AUTH_ERROR",
      code: "UNAUTHORIZED",
      httpStatus: 401,
      title: "Authentication Failed",
      userMessage:
        "Invalid email or password. Please check your credentials and try again.",
      isTransient: false,
      isRetryable: false,
      requiresLogin: false,
      rawCode: primaryRawCode || "UNAUTHORIZED",
    };
  }

  if (signals.isAuthError && signals.statuses.some((s) => s >= 500)) {
    return {
      category: "AUTH_ERROR",
      code: "AUTH_SERVICE_UNAVAILABLE",
      httpStatus: 503,
      title: "Service Temporarily Unavailable",
      userMessage:
        "Authentication service is temporarily unavailable. Please try again in a moment.",
      isTransient: true,
      isRetryable: true,
      requiresLogin: false,
      rawCode: primaryRawCode || "AUTH_5XX",
    };
  }

  // 5. Application & PostgREST Specific Errors
  if (
    primaryRawCode === "PGRST116" ||
    primaryRawCode === "NOT_FOUND" ||
    primaryRawCode === "ENOENT" ||
    signals.statuses.includes(404) ||
    combinedMessage.includes("next_not_found")
  ) {
    return {
      category: "APPLICATION_ERROR",
      code: "NOT_FOUND",
      httpStatus: 404,
      title: "Page Not Found",
      userMessage: "The page or sector you are looking for could not be found.",
      isTransient: false,
      isRetryable: false,
      requiresLogin: false,
      rawCode: primaryRawCode || "NOT_FOUND",
    };
  }

  if (
    primaryRawCode === "42501" ||
    primaryRawCode === "PGRST301" ||
    primaryRawCode === "FORBIDDEN" ||
    signals.statuses.includes(403) ||
    combinedMessage.includes("permission denied") ||
    combinedMessage.includes("row-level security")
  ) {
    return {
      category: "APPLICATION_ERROR",
      code: "PERMISSION_DENIED",
      httpStatus: 403,
      title: "Access Denied",
      userMessage: "You do not have permission to access this page or resource.",
      isTransient: false,
      isRetryable: false,
      requiresLogin: false,
      rawCode: primaryRawCode || "FORBIDDEN",
    };
  }

  if (
    primaryRawCode === "23505" ||
    primaryRawCode === "CONFLICT" ||
    signals.statuses.includes(409)
  ) {
    return {
      category: "APPLICATION_ERROR",
      code: "CONFLICT",
      httpStatus: 409,
      title: "Request Conflict",
      userMessage:
        "The data has changed or a request is already in progress. Please refresh and try again.",
      isTransient: false,
      isRetryable: false,
      requiresLogin: false,
      rawCode: primaryRawCode || "CONFLICT",
    };
  }

  if (
    primaryRawCode === "OVER_REQUEST_RATE_LIMIT" ||
    primaryRawCode === "RATE_LIMIT" ||
    signals.statuses.includes(429) ||
    combinedMessage.includes("rate limit") ||
    combinedMessage.includes("too many requests")
  ) {
    return {
      category: "APPLICATION_ERROR",
      code: "RATE_LIMITED",
      httpStatus: 429,
      title: "Too Many Requests",
      userMessage:
        "Too many requests sent in a short time. Please wait a moment and try again.",
      isTransient: true,
      isRetryable: true,
      requiresLogin: false,
      rawCode: primaryRawCode || "RATE_LIMIT",
    };
  }

  if (
    signals.names.includes("ZodError") ||
    primaryRawCode === "VALIDATION_ERROR" ||
    primaryRawCode === "22P02" ||
    signals.statuses.includes(400) ||
    signals.statuses.includes(422)
  ) {
    return {
      category: "APPLICATION_ERROR",
      code: "VALIDATION_ERROR",
      httpStatus: 400,
      title: "Invalid Request Data",
      userMessage:
        "The submitted data is invalid. Please review your input and try again.",
      isTransient: false,
      isRetryable: false,
      requiresLogin: false,
      rawCode: primaryRawCode || "VALIDATION_ERROR",
    };
  }

  if (
    signals.names.includes("SyntaxError") ||
    primaryRawCode === "INVALID_RESPONSE" ||
    combinedMessage.includes("unexpected token") ||
    combinedMessage.includes("invalid json")
  ) {
    return {
      category: "APPLICATION_ERROR",
      code: "INVALID_RESPONSE",
      httpStatus: 502,
      title: "Service Temporarily Unavailable",
      userMessage:
        "Our service is experiencing a temporary disruption. Please try again shortly.",
      isTransient: true,
      isRetryable: true,
      requiresLogin: false,
      rawCode: primaryRawCode || "INVALID_RESPONSE",
    };
  }

  if (primaryRawCode && primaryRawCode.startsWith("PGRST")) {
    return {
      category: "SUPABASE_ERROR",
      code: "SUPABASE_REST_ERROR",
      httpStatus: 500,
      title: "Service Temporarily Unavailable",
      userMessage:
        "Our service is experiencing a temporary disruption. Please try again shortly.",
      isTransient: false,
      isRetryable: false,
      requiresLogin: false,
      rawCode: primaryRawCode,
    };
  }

  return {
    category: "APPLICATION_ERROR",
    code: "UNEXPECTED_SERVER_ERROR",
    httpStatus: 500,
    title: "System Error",
    userMessage:
      "An unexpected system error occurred. Please try again shortly.",
    isTransient: false,
    isRetryable: true,
    requiresLogin: false,
    rawCode: primaryRawCode || "INTERNAL_ERROR",
  };
}

export function isTransientBackendError(error: unknown): boolean {
  return classifyError(error).isTransient;
}

export function isNetworkFailure(error: unknown): boolean {
  return classifyError(error).category === "NETWORK_ERROR";
}

export function isAuthRetryableError(error: unknown): boolean {
  return classifyError(error).code === "SUPABASE_AUTH_RETRYABLE";
}

export interface IdempotentRetryOptions {
  idempotent: true;
  maxAttempts?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  signal?: AbortSignal;
  shouldRetry?: (error: unknown, attempt: number) => boolean;
  onRetry?: (error: unknown, nextAttempt: number, delayMs: number) => void;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason ?? new Error("Operation aborted"));
      return;
    }

    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);

    function onAbort() {
      clearTimeout(timer);
      reject(signal?.reason ?? new Error("Operation aborted"));
    }

    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

export async function retryIdempotentOperation<T>(
  operation: () => Promise<T>,
  options: IdempotentRetryOptions,
): Promise<T> {
  if (!options?.idempotent) {
    throw new Error("retryIdempotentOperation requires idempotent: true");
  }

  const maxAttempts = Math.min(Math.max(options.maxAttempts ?? 3, 1), 5);
  const baseDelayMs = Math.max(options.baseDelayMs ?? 250, 50);
  const maxDelayMs = Math.max(options.maxDelayMs ?? 2000, baseDelayMs);

  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    if (options.signal?.aborted) {
      throw options.signal.reason ?? new Error("Operation aborted");
    }

    try {
      return await operation();
    } catch (error) {
      lastError = error;

      if (attempt >= maxAttempts) {
        break;
      }

      const canRetry = options.shouldRetry
        ? options.shouldRetry(error, attempt)
        : classifyError(error).isRetryable;

      if (!canRetry) {
        break;
      }

      const exponential = Math.min(baseDelayMs * 2 ** (attempt - 1), maxDelayMs);
      const jitter = Math.floor(Math.random() * Math.min(100, exponential * 0.25));
      const delayMs = exponential + jitter;

      options.onRetry?.(error, attempt + 1, delayMs);
      await sleep(delayMs, options.signal);
    }
  }

  throw lastError;
}