// =====================================================
// SUPABASE QUERY LOGGING UTILITY - FIXED VERSION
// =====================================================
// Comprehensive logging for all Supabase operations
// to help diagnose schema and auth issues

export interface QueryLog {
  timestamp: string;
  operation: string;
  table?: string;
  method: string;
  userId?: string;
  error?: any;
  duration?: number;
  context?: string;
  metadata?: any;
}

class SupabaseLogger {
  private logs: QueryLog[] = [];
  private maxLogs = 1000; // Keep last 1000 logs in memory

  // FIXED: Renamed from logQuery to avoid naming conflict
  private writeLog(log: QueryLog) {
    // Add to memory logs
    this.logs.push(log);
    
    // Keep only recent logs
    if (this.logs.length > this.maxLogs) {
      this.logs = this.logs.slice(-this.maxLogs);
    }

    // Console output with structured format
    const logLevel = log.error ? 'error' : 'info';
    const message = `[SupabaseQuery][${log.operation}] ${log.method}${log.table ? ` on ${log.table}` : ''}`;
    
    if (log.error) {
      // Filter out "Auth session missing!" as it's expected for guest users
      if (log.error?.message === "Auth session missing!") {
        return; // Don't log this as an error - it's normal for unauthenticated users
      }
      
      console.error(message, {
        ...log,
        error: {
          message: log.error?.message,
          details: log.error?.details,
          hint: log.error?.hint,
          code: log.error?.code,
          stack: log.error?.stack
        }
      });
    } else {
      console.log(message, log);
    }
  }

  // Wrapper for any Supabase query with logging - FIXED VERSION
  async logQuery<T>(
    operation: string,
    queryFn: () => Promise<T>,
    options: {
      table?: string;
      method: string;
      userId?: string;
      context?: string;
      metadata?: any;
    } = { method: 'unknown' }
  ): Promise<T> {
    // FIXED: Add validation for queryFn
    if (typeof queryFn !== "function") {
      throw new TypeError("queryFn must be a function");
    }

    const startTime = Date.now();
    const log: QueryLog = {
      timestamp: new Date().toISOString(),
      operation,
      table: options.table,
      method: options.method,
      userId: options.userId,
      context: options.context,
      metadata: options.metadata
    };

    try {
      const result = await queryFn();
      
      // FIXED: Use writeLog instead of recursive logQuery call
      this.writeLog({
        ...log,
        duration: Date.now() - startTime
      });

      return result;
    } catch (error) {
      // FIXED: Use writeLog instead of recursive logQuery call
      this.writeLog({
        ...log,
        duration: Date.now() - startTime,
        error
      });

      throw error;
    }
  }

  // Get recent logs for debugging
  getRecentLogs(count: number = 50): QueryLog[] {
    return this.logs.slice(-count);
  }

  // Get error logs only
  getErrorLogs(count: number = 20): QueryLog[] {
    return this.logs
      .filter(log => log.error)
      .slice(-count);
  }

  // Clear logs
  clearLogs() {
    this.logs = [];
  }

  // Export logs for analysis
  exportLogs(): QueryLog[] {
    return [...this.logs];
  }
}

// Global logger instance
const supabaseLogger = new SupabaseLogger();

// FIXED: Proxy-based Supabase client wrapper that preserves all methods
export function createLoggedSupabaseClient(supabase: any, context: string = 'unknown') {
  return new Proxy(supabase, {
    get(target, prop) {
      // Handle auth methods with logging
      if (prop === 'auth') {
        return new Proxy(target.auth, {
          get(authTarget, authProp) {
            // Override specific auth methods with logging
            if (authProp === 'signInWithPassword') {
              return async (credentials: any) => {
                return supabaseLogger.logQuery(
                  'auth.signInWithPassword',
                  () => authTarget.signInWithPassword(credentials),
                  {
                    method: 'signInWithPassword',
                    context,
                    metadata: { email: credentials.email }
                  }
                );
              };
            }
            
            if (authProp === 'signUp') {
              return async (credentials: any) => {
                return supabaseLogger.logQuery(
                  'auth.signUp',
                  () => authTarget.signUp(credentials),
                  {
                    method: 'signUp',
                    context,
                    metadata: { email: credentials.email }
                  }
                );
              };
            }
            
            if (authProp === 'signOut') {
              return async () => {
                return supabaseLogger.logQuery(
                  'auth.signOut',
                  () => authTarget.signOut(),
                  {
                    method: 'signOut',
                    context
                  }
                );
              };
            }
            
            if (authProp === 'getUser') {
              return async () => {
                return supabaseLogger.logQuery(
                  'auth.getUser',
                  () => authTarget.getUser(),
                  {
                    method: 'getUser',
                    context
                  }
                );
              };
            }
            
            // Return all other auth methods as-is
            return authTarget[authProp];
          }
        });
      }
      
      // Handle 'from' method with query builder logging
      if (prop === 'from') {
        return (table: string) => {
          const originalFrom = target.from(table);
          return createLoggedQueryBuilder(originalFrom, 'select', table, context);
        };
      }
      
      // Return all other properties/methods as-is (rpc, storage, etc.)
      return target[prop];
    }
  });
}

// FIXED: Query builder wrapper with recursion protection
function createLoggedQueryBuilder(queryBuilder: any, method: string, table: string, context: string) {
  // Add a marker to detect already wrapped objects
  const wrappedSymbol = Symbol('wrapped');
  
  // If already wrapped, return as-is to prevent infinite recursion
  if ((queryBuilder as any)[wrappedSymbol]) {
    return queryBuilder;
  }
  
  const wrappedQueryBuilder = new Proxy(queryBuilder, {
    get(target, prop) {
      const originalMethod = target[prop];
      
      // Handle terminal methods that execute queries
      if (prop === 'single') {
        return () => {
          return supabaseLogger.logQuery(
            `${table}.${method}`,
            () => originalMethod.call(target),
            {
              table,
              method: 'single',
              context
            }
          );
        };
      }
      
      if (prop === 'maybeSingle') {
        return () => {
          return supabaseLogger.logQuery(
            `${table}.${method}`,
            () => originalMethod.call(target),
            {
              table,
              method: 'maybeSingle',
              context
            }
          );
        };
      }
      
      // Handle chaining methods
      if (typeof originalMethod === 'function' && 
          ['select', 'insert', 'update', 'delete', 'eq', 'neq', 'gt', 'gte', 'lt', 'lte', 
           'like', 'ilike', 'in', 'order', 'limit', 'filter', 'match', 'not'].includes(prop as string)) {
        return (...args: any[]) => {
          const result = originalMethod.apply(target, args);
          return createLoggedQueryBuilder(result, method, table, context);
        };
      }
      
      // Return all other properties as-is
      return originalMethod;
    }
  });
  
  // Mark as wrapped to prevent double-wrapping
  (wrappedQueryBuilder as any)[wrappedSymbol] = true;
  
  return wrappedQueryBuilder;
}

// Export logger instance for direct access
export { supabaseLogger };

// Helper functions for accessing logs
export function getRecentSupabaseLogs(count?: number) {
  return supabaseLogger.getRecentLogs(count);
}

export function getSupabaseErrorLogs(count?: number) {
  return supabaseLogger.getErrorLogs(count);
}

export function clearSupabaseLogs() {
  supabaseLogger.clearLogs();
}

// Server-side log export function
export function exportSupabaseLogs() {
  return supabaseLogger.exportLogs();
}
