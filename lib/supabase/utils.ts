

/**
 * Standard error response type
 */
export interface SupabaseError {
  message: string;
  details?: string;
  hint?: string;
  code?: string;
}

/**
 * Result wrapper for consistent error handling
 */
export interface SupabaseResult<T> {
  data: T | null;
  error: SupabaseError | null;
  success: boolean;
}

/**
 * Wrap Supabase operations with consistent error handling
 */
export async function supabaseOperation<T>(
  operation: () => Promise<{ data: T | null; error: any }>,
  errorMessage: string = "Operation failed"
): Promise<SupabaseResult<T>> {
  try {
    const result = await operation();
    
    if (result.error) {
      return {
        data: null,
        error: {
          message: result.error.message || errorMessage,
          details: result.error.details,
          hint: result.error.hint,
          code: result.error.code,
        },
        success: false,
      };
    }
    
    return {
      data: result.data,
      error: null,
      success: true,
    };
  } catch (error) {
    return {
      data: null,
      error: {
        message: error instanceof Error ? error.message : errorMessage,
      },
      success: false,
    };
  }
}

/**
 * Check if error is a network error
 */
function isNetworkError(error: SupabaseError): boolean {
  return error.message.includes("fetch") || 
         error.message.includes("network") ||
         error.message.includes("connection");
}

/**
 * Check if error is a permission error
 */
function isPermissionError(error: SupabaseError): boolean {
  return error.code === "42501" || // permission_denied
         error.message.includes("permission") ||
         error.message.includes("unauthorized");
}

/**
 * Format error message for user display
 */
export function formatErrorMessage(error: SupabaseError): string {
  if (isNetworkError(error)) {
    return "Network error. Please check your connection and try again.";
  }
  
  if (isPermissionError(error)) {
    return "You don't have permission to perform this action.";
  }
  
  // Return user-friendly message or fallback
  return error.hint || error.message || "An unexpected error occurred.";
}
