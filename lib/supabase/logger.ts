// =====================================================
// SUPABASE QUERY LOGGING UTILITY - SANITIZED & RESILIENT
// =====================================================
// Structured, sanitized, deduplicated logging for Supabase operations

import {
  classifyError,
  type ErrorCategory,
  type HibiErrorCode,
} from "../errors/error-classifier";
import {
  logClassifiedError,
  sanitizeLogData,
} from "../errors/error-logger";

export interface QueryLog {
  timestamp: string;
  operation: string;
  table?: string;
  method: string;
  userId?: string;
  category?: ErrorCategory;
  code?: HibiErrorCode;
  isTransient?: boolean;
  error?: {
    message?: string;
    code?: string;
    category?: ErrorCategory;
    hibiCode?: HibiErrorCode;
  };
  duration?: number;
  context?: string;
  metadata?: Record<string, unknown>;
}

class SupabaseLogger {
  private logs: QueryLog[] = [];
  private maxLogs = 500;

  private writeLog(rawLog: {
    timestamp: string;
    operation: string;
    table?: string;
    method: string;
    userId?: string;
    error?: unknown;
    duration?: number;
    context?: string;
    metadata?: Record<string, unknown>;
  }) {
    const sanitizedMetadata = rawLog.metadata
      ? (sanitizeLogData(rawLog.metadata) as Record<string, unknown>)
      : undefined;

    if (rawLog.error) {
      const classified = classifyError(rawLog.error);

      // Expected unauthenticated state for guest users
      if (
        classified.code === "UNAUTHENTICATED" &&
        rawLog.operation === "auth.getUser"
      ) {
        return;
      }

      const logContext = `${rawLog.context || "supabase"}:${rawLog.operation}${
        rawLog.table ? `:${rawLog.table}` : ""
      }`;

      logClassifiedError(rawLog.error, {
        context: logContext,
        metadata: {
          method: rawLog.method,
          ...(rawLog.table ? { table: rawLog.table } : {}),
          ...(rawLog.duration !== undefined ? { duration: rawLog.duration } : {}),
          ...(sanitizedMetadata ? { metadata: sanitizedMetadata } : {}),
        },
      });

      const entry: QueryLog = {
        timestamp: rawLog.timestamp,
        operation: rawLog.operation,
        table: rawLog.table,
        method: rawLog.method,
        userId: rawLog.userId ? "[REDACTED]" : undefined,
        category: classified.category,
        code: classified.code,
        isTransient: classified.isTransient,
        error: {
          message: classified.userMessage,
          code: classified.rawCode,
          category: classified.category,
          hibiCode: classified.code,
        },
        duration: rawLog.duration,
        context: rawLog.context,
        metadata: sanitizedMetadata,
      };

      this.logs.push(entry);
    } else {
      const entry: QueryLog = {
        timestamp: rawLog.timestamp,
        operation: rawLog.operation,
        table: rawLog.table,
        method: rawLog.method,
        userId: rawLog.userId ? "[REDACTED]" : undefined,
        duration: rawLog.duration,
        context: rawLog.context,
        metadata: sanitizedMetadata,
      };

      this.logs.push(entry);

      if (
        typeof process !== "undefined" &&
        process.env?.NODE_ENV === "development"
      ) {
        const message = `[SupabaseQuery][${entry.operation}] ${entry.method}${
          entry.table ? ` on ${entry.table}` : ""
        }`;
        console.log(message, {
          timestamp: entry.timestamp,
          duration: entry.duration,
          context: entry.context,
        });
      }
    }

    if (this.logs.length > this.maxLogs) {
      this.logs = this.logs.slice(-this.maxLogs);
    }
  }

  async logQuery<T>(
    operation: string,
    queryFn: () => Promise<T>,
    options: {
      table?: string;
      method: string;
      userId?: string;
      context?: string;
      metadata?: Record<string, unknown>;
    } = { method: "unknown" },
  ): Promise<T> {
    if (typeof queryFn !== "function") {
      throw new TypeError("queryFn must be a function");
    }

    const startTime = Date.now();
    const baseLog = {
      timestamp: new Date().toISOString(),
      operation,
      table: options.table,
      method: options.method,
      userId: options.userId,
      context: options.context,
      metadata: options.metadata,
    };

    try {
      const result = await queryFn();
      const maybeError =
        result && typeof result === "object" && "error" in result
          ? (result as { error?: unknown }).error
          : undefined;

      this.writeLog({
        ...baseLog,
        duration: Date.now() - startTime,
        ...(maybeError ? { error: maybeError } : {}),
      });

      return result;
    } catch (error) {
      this.writeLog({
        ...baseLog,
        duration: Date.now() - startTime,
        error,
      });

      throw error;
    }
  }

  getRecentLogs(count: number = 50): QueryLog[] {
    return this.logs.slice(-count);
  }

  getErrorLogs(count: number = 20): QueryLog[] {
    return this.logs.filter((log) => log.error).slice(-count);
  }

  clearLogs() {
    this.logs = [];
  }

  exportLogs(): QueryLog[] {
    return [...this.logs];
  }
}

const supabaseLogger = new SupabaseLogger();

export function createLoggedSupabaseClient(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any,
  context: string = "unknown",
) {
  return new Proxy(supabase, {
    get(target, prop) {
      if (prop === "auth") {
        return new Proxy(target.auth, {
          get(authTarget, authProp) {
            if (authProp === "signInWithPassword") {
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              return async (credentials: any) => {
                return supabaseLogger.logQuery(
                  "auth.signInWithPassword",
                  () => authTarget.signInWithPassword(credentials),
                  {
                    method: "signInWithPassword",
                    context,
                  },
                );
              };
            }

            if (authProp === "signUp") {
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              return async (credentials: any) => {
                return supabaseLogger.logQuery(
                  "auth.signUp",
                  () => authTarget.signUp(credentials),
                  {
                    method: "signUp",
                    context,
                  },
                );
              };
            }

            if (authProp === "signOut") {
              return async () => {
                return supabaseLogger.logQuery(
                  "auth.signOut",
                  () => authTarget.signOut(),
                  {
                    method: "signOut",
                    context,
                  },
                );
              };
            }

            if (authProp === "getUser") {
              return async () => {
                return supabaseLogger.logQuery(
                  "auth.getUser",
                  () => authTarget.getUser(),
                  {
                    method: "getUser",
                    context,
                  },
                );
              };
            }

            return authTarget[authProp];
          },
        });
      }

      if (prop === "from") {
        return (table: string) => {
          const originalFrom = target.from(table);
          return createLoggedQueryBuilder(originalFrom, "select", table, context);
        };
      }

      return target[prop];
    },
  });
}

function createLoggedQueryBuilder(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  queryBuilder: any,
  method: string,
  table: string,
  context: string,
) {
  const wrappedSymbol = Symbol("wrapped");

  if (queryBuilder && queryBuilder[wrappedSymbol]) {
    return queryBuilder;
  }

  const wrappedQueryBuilder = new Proxy(queryBuilder, {
    get(target, prop) {
      const originalMethod = target[prop];

      if (prop === "single") {
        return () => {
          return supabaseLogger.logQuery(
            `${table}.${method}`,
            () => originalMethod.call(target),
            {
              table,
              method: "single",
              context,
            },
          );
        };
      }

      if (prop === "maybeSingle") {
        return () => {
          return supabaseLogger.logQuery(
            `${table}.${method}`,
            () => originalMethod.call(target),
            {
              table,
              method: "maybeSingle",
              context,
            },
          );
        };
      }

      if (
        typeof originalMethod === "function" &&
        [
          "select",
          "insert",
          "update",
          "delete",
          "eq",
          "neq",
          "gt",
          "gte",
          "lt",
          "lte",
          "like",
          "ilike",
          "in",
          "order",
          "limit",
          "filter",
          "match",
          "not",
        ].includes(prop as string)
      ) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return (...args: any[]) => {
          const result = originalMethod.apply(target, args);
          return createLoggedQueryBuilder(result, method, table, context);
        };
      }

      return originalMethod;
    },
  });

  if (wrappedQueryBuilder && typeof wrappedQueryBuilder === "object") {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (wrappedQueryBuilder as any)[wrappedSymbol] = true;
  }

  return wrappedQueryBuilder;
}