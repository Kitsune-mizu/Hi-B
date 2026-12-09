import {
  classifyError,
  type ClassifiedError,
  type ErrorCategory,
  type HibiErrorCode,
} from "./error-classifier";

export interface StructuredErrorLog {
  timestamp: string;
  environment: string;
  category: ErrorCategory;
  code: HibiErrorCode;
  rawCode?: string;
  context: string;
  httpStatus: number;
  isTransient: boolean;
  metadata?: Record<string, unknown>;
  technical?: {
    message?: string;
    details?: string;
    hint?: string;
    stack?: string;
  };
  suppressedDuplicates?: number;
}

export interface LogErrorOptions {
  context: string;
  metadata?: Record<string, unknown>;
  dedupeWindowMs?: number;
  silent?: boolean;
}

export interface SafePublicErrorResponse {
  error: string;
  code: HibiErrorCode;
  category: ErrorCategory;
  retryable: boolean;
  requiresLogin: boolean;
}

const SENSITIVE_KEY_PATTERN =
  /pass(word|phrase|wd)?|pw|secret|token|cookie|auth(orization)?|api[-_]?key|service[-_]?role|session|credential|ssn|card|cvv|email|phone|address|street|subdistrict|district|otp|pin/i;

const JWT_PATTERN = /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g;
const BEARER_PATTERN = /Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi;
const EMAIL_PATTERN = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const SECRET_KV_PATTERN =
  /\b(password|passwd|pw|secret|token|refresh_token|access_token|api_key)\b(\s*[:=]\s*)(["']?)[^\s,;}"']+\3/gi;
const INTERNAL_ENDPOINT_PATTERN =
  /(?:https?:\/\/)?(?:127\.0\.0\.1|localhost|0\.0\.0\.0|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3})(?::\d+)?/gi;

function getRuntimeEnvironment(): string {
  if (typeof process !== "undefined" && process.env?.NODE_ENV) {
    return process.env.NODE_ENV;
  }
  return "production";
}

function sanitizeString(value: string, redactInternalEndpoints = false): string {
  let sanitized = value
    .replace(BEARER_PATTERN, "Bearer [REDACTED]")
    .replace(JWT_PATTERN, "[REDACTED_JWT]")
    .replace(EMAIL_PATTERN, "[REDACTED_EMAIL]")
    .replace(SECRET_KV_PATTERN, "$1$2$3[REDACTED]$3");

  if (redactInternalEndpoints) {
    sanitized = sanitized.replace(INTERNAL_ENDPOINT_PATTERN, "[INTERNAL_ENDPOINT]");
  }

  return sanitized;
}

export function sanitizeLogData(
  value: unknown,
  depth = 0,
  seen = new WeakSet<object>(),
): unknown {
  if (value === null || value === undefined) {
    return value;
  }

  if (typeof value === "string") {
    return sanitizeString(value, getRuntimeEnvironment() === "production");
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return value;
  }

  if (depth > 4) {
    return "[TRUNCATED]";
  }

  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => sanitizeLogData(item, depth + 1, seen));
  }

  if (typeof value === "object") {
    if (seen.has(value)) {
      return "[CIRCULAR]";
    }
    seen.add(value);

    const sanitizedObj: Record<string, unknown> = {};
    for (const [key, entryValue] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        sanitizedObj[key] = "[REDACTED]";
        continue;
      }
      sanitizedObj[key] = sanitizeLogData(entryValue, depth + 1, seen);
    }
    return sanitizedObj;
  }

  return String(value);
}

interface DedupeEntry {
  lastLoggedAt: number;
  suppressedCount: number;
}

const DEFAULT_DEDUPE_WINDOW_MS = 10_000;
const MAX_DEDUPE_KEYS = 250;
const dedupeRegistry = new Map<string, DedupeEntry>();

export function resetErrorLogDeduplication(): void {
  dedupeRegistry.clear();
}

function checkDeduplication(
  dedupeKey: string,
  now: number,
  windowMs: number,
): { shouldEmit: boolean; suppressedDuplicates: number } {
  if (windowMs <= 0) {
    return { shouldEmit: true, suppressedDuplicates: 0 };
  }

  const existing = dedupeRegistry.get(dedupeKey);
  if (existing && now - existing.lastLoggedAt < windowMs) {
    existing.suppressedCount += 1;
    return { shouldEmit: false, suppressedDuplicates: existing.suppressedCount };
  }

  const suppressed = existing?.suppressedCount ?? 0;

  if (dedupeRegistry.size >= MAX_DEDUPE_KEYS) {
    const oldestKey = dedupeRegistry.keys().next().value;
    if (oldestKey) {
      dedupeRegistry.delete(oldestKey);
    }
  }

  dedupeRegistry.set(dedupeKey, {
    lastLoggedAt: now,
    suppressedCount: 0,
  });

  return { shouldEmit: true, suppressedDuplicates: suppressed };
}

function extractTechnicalDetails(
  error: unknown,
  isProduction: boolean,
): StructuredErrorLog["technical"] | undefined {
  if (!error || typeof error !== "object") {
    if (typeof error === "string" && error.trim()) {
      return { message: sanitizeString(error, isProduction) };
    }
    return undefined;
  }

  const errObj = error as {
    message?: unknown;
    details?: unknown;
    hint?: unknown;
    stack?: unknown;
  };

  const technical: NonNullable<StructuredErrorLog["technical"]> = {};

  if (typeof errObj.message === "string" && errObj.message) {
    technical.message = sanitizeString(errObj.message, isProduction);
  }
  if (typeof errObj.details === "string" && errObj.details) {
    technical.details = sanitizeString(errObj.details, isProduction);
  }
  if (typeof errObj.hint === "string" && errObj.hint) {
    technical.hint = sanitizeString(errObj.hint, isProduction);
  }
  // Never emit raw stack traces in production
  if (!isProduction && typeof errObj.stack === "string" && errObj.stack) {
    technical.stack = sanitizeString(errObj.stack, false);
  }

  return Object.keys(technical).length > 0 ? technical : undefined;
}

export function logClassifiedError(
  error: unknown,
  options: LogErrorOptions,
): { classified: ClassifiedError; logEntry: StructuredErrorLog | null } {
  const classified = classifyError(error);
  const env = getRuntimeEnvironment();
  const isProduction = env === "production";
  const now = Date.now();
  const windowMs = options.dedupeWindowMs ?? DEFAULT_DEDUPE_WINDOW_MS;
  const dedupeKey = `${classified.category}:${classified.code}:${options.context}`;

  const { shouldEmit, suppressedDuplicates } = checkDeduplication(
    dedupeKey,
    now,
    windowMs,
  );

  if (!shouldEmit) {
    return { classified, logEntry: null };
  }

  const sanitizedMeta = options.metadata
    ? (sanitizeLogData(options.metadata) as Record<string, unknown>)
    : undefined;

  const logEntry: StructuredErrorLog = {
    timestamp: new Date(now).toISOString(),
    environment: env,
    category: classified.category,
    code: classified.code,
    ...(classified.rawCode ? { rawCode: classified.rawCode } : {}),
    context: options.context,
    httpStatus: classified.httpStatus,
    isTransient: classified.isTransient,
    ...(sanitizedMeta && Object.keys(sanitizedMeta).length > 0
      ? { metadata: sanitizedMeta }
      : {}),
    ...(extractTechnicalDetails(error, isProduction)
      ? { technical: extractTechnicalDetails(error, isProduction) }
      : {}),
    ...(suppressedDuplicates > 0 ? { suppressedDuplicates } : {}),
  };

  if (!options.silent) {
    const prefix = `[HibiError][${classified.category}][${classified.code}] (${options.context})`;
    if (classified.isTransient) {
      console.warn(prefix, logEntry);
    } else {
      console.error(prefix, logEntry);
    }
  }

  return { classified, logEntry };
}

/**
 * Builds a completely safe error payload for client / public API responses.
 * Never includes stack traces, IP addresses, ports, internal URLs, tokens, or DB details.
 */
export function buildSafePublicError(error: unknown): {
  status: number;
  body: SafePublicErrorResponse;
  classified: ClassifiedError;
} {
  const classified = classifyError(error);

  return {
    status: classified.httpStatus,
    classified,
    body: {
      error: classified.userMessage,
      code: classified.code,
      category: classified.category,
      retryable: classified.isRetryable,
      requiresLogin: classified.requiresLogin,
    },
  };
}