/**
 * Server Action Response Utilities
 * Standardized response formats for all server actions and API handlers
 */

import {
  classifyError,
  type ErrorCategory,
  type HibiErrorCode,
} from "./errors/error-classifier";
import {
  buildSafePublicError,
  logClassifiedError,
  type SafePublicErrorResponse,
} from "./errors/error-logger";

export type ActionResponse<T = undefined> =
  | {
      success: true;
      data: T;
    }
  | {
      success: false;
      error: string;
      code?: string;
      category?: ErrorCategory;
      retryable?: boolean;
      requiresLogin?: boolean;
    };

export function successResponse<T>(data: T): ActionResponse<T> {
  return {
    success: true,
    data,
  };
}

export function errorResponse<T = undefined>(
  message: string,
  code: string = "UNKNOWN_ERROR",
  meta?: {
    category?: ErrorCategory;
    retryable?: boolean;
    requiresLogin?: boolean;
  },
): ActionResponse<T> {
  return {
    success: false,
    error: message,
    code,
    ...(meta?.category ? { category: meta.category } : {}),
    ...(meta?.retryable !== undefined ? { retryable: meta.retryable } : {}),
    ...(meta?.requiresLogin !== undefined
      ? { requiresLogin: meta.requiresLogin }
      : {}),
  };
}

/**
 * Classifies an unknown error, records a sanitized log entry, and returns a safe
 * user-facing ActionResponse without leaking internal details.
 */
export function classifiedErrorResponse<T = undefined>(
  error: unknown,
  context: string = "server-action",
  metadata?: Record<string, unknown>,
): ActionResponse<T> {
  const { classified } = logClassifiedError(error, {
    context,
    metadata,
  });

  return {
    success: false,
    error: classified.userMessage,
    code: classified.code,
    category: classified.category,
    retryable: classified.isRetryable,
    requiresLogin: classified.requiresLogin,
  };
}

/**
 * Builds a sanitized HTTP status + JSON body pair for Route Handlers.
 */
export function createSafeApiErrorPayload(
  error: unknown,
  context: string = "api-route",
  metadata?: Record<string, unknown>,
): { status: number; body: SafePublicErrorResponse } {
  logClassifiedError(error, {
    context,
    metadata,
  });

  const safe = buildSafePublicError(error);
  return {
    status: safe.status,
    body: safe.body,
  };
}

export function mapErrorCodeToActionCode(code: HibiErrorCode): string {
  switch (code) {
    case "CONNECTION_REFUSED":
    case "DNS_LOOKUP_FAILED":
    case "REQUEST_TIMEOUT":
    case "NETWORK_UNREACHABLE":
    case "FETCH_FAILED":
      return ERROR_CODES.NETWORK_ERROR;
    case "SUPABASE_AUTH_RETRYABLE":
    case "SUPABASE_UNAVAILABLE":
    case "DATABASE_CONNECTION_ERROR":
    case "AUTH_SERVICE_UNAVAILABLE":
    case "INVALID_RESPONSE":
      return ERROR_CODES.SERVICE_UNAVAILABLE;
    case "SESSION_EXPIRED":
    case "UNAUTHENTICATED":
      return ERROR_CODES.SESSION_EXPIRED;
    case "UNAUTHORIZED":
      return ERROR_CODES.UNAUTHORIZED;
    case "PERMISSION_DENIED":
    case "EMAIL_UNVERIFIED":
      return ERROR_CODES.FORBIDDEN;
    case "NOT_FOUND":
      return ERROR_CODES.NOT_FOUND;
    case "VALIDATION_ERROR":
      return ERROR_CODES.VALIDATION_ERROR;
    case "CONFLICT":
      return ERROR_CODES.CONFLICT;
    case "RATE_LIMITED":
      return ERROR_CODES.RATE_LIMIT;
    case "SUPABASE_REST_ERROR":
      return ERROR_CODES.DATABASE_ERROR;
    default:
      return ERROR_CODES.INTERNAL_ERROR;
  }
}

export { classifyError };

export const ERROR_CODES = {
  UNAUTHORIZED: "UNAUTHORIZED",
  FORBIDDEN: "FORBIDDEN",
  SESSION_EXPIRED: "SESSION_EXPIRED",
  NOT_FOUND: "NOT_FOUND",
  VALIDATION_ERROR: "VALIDATION_ERROR",
  INSUFFICIENT_STOCK: "INSUFFICIENT_STOCK",
  PAYMENT_FAILED: "PAYMENT_FAILED",
  DATABASE_ERROR: "DATABASE_ERROR",
  NETWORK_ERROR: "NETWORK_ERROR",
  SERVICE_UNAVAILABLE: "SERVICE_UNAVAILABLE",
  CONFLICT: "CONFLICT",
  RATE_LIMIT: "RATE_LIMIT",
  INTERNAL_ERROR: "INTERNAL_ERROR",
} as const;