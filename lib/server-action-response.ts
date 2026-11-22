/**
 * Server Action Response Utilities
 * Standardized response formats for all server actions
 */

import { ERROR_MESSAGES } from "@/lib/constants";

/**
 * Standard action response type (union biar lebih aman)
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

/**
 * Success response builder
 */
export function successResponse<T>(data: T): ActionResponse<T> {
  return {
    success: true,
    data,
  };
}

/**
 * Error response builder
 */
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

/**
 * Standardized error codes
 */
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

/**
 * Handle authentication check
 */
export function checkAuthenticated(
  userId: string | undefined
): ActionResponse | null {
  if (!userId) {
    return errorResponse(
      ERROR_MESSAGES.UNAUTHORIZED,
      ERROR_CODES.UNAUTHORIZED
    );
  }
  return null;
}