/**
 * Server Action Response Utilities
 * Standardized response formats for all server actions
 */

export type ActionResponse<T = undefined> =
  | {
      success: true;
      data: T;
    }
  | {
      success: false;
      error: string;
      code?: string;
    };

export function successResponse<T>(data: T): ActionResponse<T> {
  return {
    success: true,
    data,
  };
}

export function errorResponse<T = undefined>(
  message: string,
  code: string = "UNKNOWN_ERROR"
): ActionResponse<T> {
  return {
    success: false,
    error: message,
    code,
  };
}

export const ERROR_CODES = {
  UNAUTHORIZED: "UNAUTHORIZED",
  NOT_FOUND: "NOT_FOUND",
  VALIDATION_ERROR: "VALIDATION_ERROR",
  INSUFFICIENT_STOCK: "INSUFFICIENT_STOCK",
  PAYMENT_FAILED: "PAYMENT_FAILED",
  DATABASE_ERROR: "DATABASE_ERROR",
  CONFLICT: "CONFLICT",
  RATE_LIMIT: "RATE_LIMIT",
  INTERNAL_ERROR: "INTERNAL_ERROR",
} as const;
