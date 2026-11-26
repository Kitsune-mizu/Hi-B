import {
  classifyError,
  retryIdempotentOperation,
  type ClassifiedError,
  type ErrorCategory,
  type HibiErrorCode,
} from "../errors/error-classifier";
import { logClassifiedError } from "../errors/error-logger";

/**
 * Standard error response type
 */
export interface SupabaseError {
  message: string;
  details?: string;
  hint?: string;
  code?: string;
  category?: ErrorCategory;
  hibiCode?: HibiErrorCode;
  userMessage?: string;
  isTransient?: boolean;
  isRetryable?: boolean;
}

/**
 * Result wrapper for consistent error handling
 */
export interface SupabaseResult<T> {
  data: T | null;
  error: SupabaseError | null;
  success: boolean;
  classified?: ClassifiedError;
}

export interface SupabaseOperationOptions {
  context?: string;
  /** Must be explicitly true to enable bounded automatic retries for transient failures. */
  idempotent?: boolean;
  maxAttempts?: number;
}

function buildSupabaseError(
  rawError: unknown,
  fallbackMessage: string,
  classified: ClassifiedError,
): SupabaseError {
  const errObj =
    rawError && typeof rawError === "object"
      ? (rawError as {
          message?: unknown;
          details?: unknown;
          hint?: unknown;
          code?: unknown;
        })
      : null;

  return {
    message:
      typeof errObj?.message === "string" && errObj.message
        ? errObj.message
        : rawError instanceof Error
          ? rawError.message
          : fallbackMessage,
    ...(typeof errObj?.details === "string" && errObj.details
      ? { details: errObj.details }
      : {}),
    ...(typeof errObj?.hint === "string" && errObj.hint
      ? { hint: errObj.hint }
      : {}),
    ...(typeof errObj?.code === "string" && errObj.code
      ? { code: errObj.code }
      : {}),
    category: classified.category,
    hibiCode: classified.code,
    userMessage: classified.userMessage,
    isTransient: classified.isTransient,
    isRetryable: classified.isRetryable,
  };
}

/**
 * Wrap Supabase operations with consistent error classification, safe messaging,
 * and optional bounded retry for strictly idempotent operations.
 */
export async function supabaseOperation<T>(
  operation: () => Promise<{ data: T | null; error: unknown }>,
  errorMessage: string = "Operation failed",
  options?: SupabaseOperationOptions,
): Promise<SupabaseResult<T>> {
  const executeOnce = async () => {
    const result = await operation();
    if (result.error) {
      const classified = classifyError(result.error);
      if (options?.idempotent && classified.isTransient) {
        throw result.error;
      }
      return result;
    }
    return result;
  };

  try {
    const result = options?.idempotent
      ? await retryIdempotentOperation(executeOnce, {
          idempotent: true,
          maxAttempts: options.maxAttempts ?? 3,
        })
      : await executeOnce();

    if (result.error) {
      const classified = classifyError(result.error);
      if (options?.context) {
        logClassifiedError(result.error, { context: options.context });
      }

      return {
        data: null,
        error: buildSupabaseError(result.error, errorMessage, classified),
        success: false,
        classified,
      };
    }

    return {
      data: result.data,
      error: null,
      success: true,
    };
  } catch (error) {
    const classified = classifyError(error);
    if (options?.context) {
      logClassifiedError(error, { context: options.context });
    }

    return {
      data: null,
      error: buildSupabaseError(error, errorMessage, classified),
      success: false,
      classified,
    };
  }
}

/**
 * Format error message for safe user display (never exposes raw IP, port, or stack trace).
 */
export function formatErrorMessage(error: SupabaseError | unknown): string {
  if (
    error &&
    typeof error === "object" &&
    "userMessage" in error &&
    typeof (error as SupabaseError).userMessage === "string" &&
    (error as SupabaseError).userMessage
  ) {
    return (error as SupabaseError).userMessage!;
  }

  return classifyError(error).userMessage;
}