/**
 * Supabase Utilities
 * Helper functions for common Supabase operations and error handling
 */

import { Database } from "@/lib/database-types";
import { userSchema, productSchema, orderSchema } from "@/lib/types";
import { z } from "zod";

// Type-safe database client
export type SupabaseClient = import("@supabase/supabase-js").SupabaseClient<Database>;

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
 * Validate user data with Zod schema
 */
export function validateUser(data: unknown): { user: any; error: string | null } {
  try {
    const user = userSchema.parse(data);
    return { user, error: null };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { user: null, error: error.issues[0]?.message || "Invalid user data" };
    }
    return { user: null, error: "Validation failed" };
  }
}

/**
 * Validate product data with Zod schema
 */
export function validateProduct(data: unknown): { product: any; error: string | null } {
  try {
    const product = productSchema.parse(data);
    return { product, error: null };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { product: null, error: error.issues[0]?.message || "Invalid product data" };
    }
    return { product: null, error: "Validation failed" };
  }
}

/**
 * Validate order data with Zod schema
 */
export function validateOrder(data: unknown): { order: any; error: string | null } {
  try {
    const order = orderSchema.parse(data);
    return { order, error: null };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { order: null, error: error.issues[0]?.message || "Invalid order data" };
    }
    return { order: null, error: "Validation failed" };
  }
}

/**
 * Retry mechanism for failed operations
 */
export async function retryOperation<T>(
  operation: () => Promise<T>,
  maxRetries: number = 3,
  delay: number = 1000
): Promise<T> {
  let lastError: Error;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      
      if (attempt === maxRetries) {
        throw lastError;
      }
      
      // Wait before retrying
      await new Promise(resolve => setTimeout(resolve, delay * attempt));
    }
  }
  
  throw lastError!;
}

/**
 * Check if error is a network error
 */
export function isNetworkError(error: SupabaseError): boolean {
  return error.message.includes("fetch") || 
         error.message.includes("network") ||
         error.message.includes("connection");
}

/**
 * Check if error is a permission error
 */
export function isPermissionError(error: SupabaseError): boolean {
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

/**
 * Pagination helper
 */
export interface PaginationOptions {
  page?: number;
  pageSize?: number;
  orderBy?: string;
  ascending?: boolean;
}

export function getPaginationQuery(options: PaginationOptions = {}) {
  const { page = 1, pageSize = 20, orderBy = "created_at", ascending = false } = options;
  
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  
  return {
    from,
    to,
    orderBy,
    ascending,
  };
}

/**
 * Realtime subscription helper
 */
export function subscribeToTable<T>(
  supabase: SupabaseClient,
  table: string,
  callback: (payload: { data: T; eventType: string }) => void,
  filter?: string
) {
  let subscription = supabase
    .channel(`${table}-changes`)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table,
        filter,
      },
      (payload) => {
        callback({
          data: payload.new as T,
          eventType: payload.eventType,
        });
      }
    )
    .subscribe();

  return () => {
    subscription.unsubscribe();
  };
}
