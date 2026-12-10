export type CircuitBreakerState = "CLOSED" | "OPEN" | "HALF_OPEN";

export interface CircuitBreakerOptions {
  failureThreshold?: number;
  resetTimeoutMs?: number;
  halfOpenMaxProbes?: number;
}

export interface CircuitBreakerSnapshot {
  name: string;
  state: CircuitBreakerState;
  failureCount: number;
  failureThreshold: number;
  resetTimeoutMs: number;
  openedAt: string | null;
  lastError: string | null;
}

export class CircuitBreakerOpenError extends Error {
  readonly code = "CIRCUIT_BREAKER_OPEN";
  readonly httpStatus = 503;

  constructor(breakerName: string) {
    super(`Circuit breaker "${breakerName}" is OPEN; external service temporarily bypassed.`);
    this.name = "CircuitBreakerOpenError";
  }
}

export class CircuitBreaker {
  readonly name: string;
  private readonly failureThreshold: number;
  private readonly resetTimeoutMs: number;
  private readonly halfOpenMaxProbes: number;

  private state: CircuitBreakerState = "CLOSED";
  private failureCount = 0;
  private openedAtMs: number | null = null;
  private halfOpenProbesInFlight = 0;
  private lastError: string | null = null;

  constructor(name: string, options: CircuitBreakerOptions = {}) {
    this.name = name;
    this.failureThreshold = Math.max(1, options.failureThreshold ?? 5);
    this.resetTimeoutMs = Math.max(1_000, options.resetTimeoutMs ?? 30_000);
    this.halfOpenMaxProbes = Math.max(1, options.halfOpenMaxProbes ?? 1);
  }

  canExecute(nowMs: number = Date.now()): boolean {
    if (this.state === "CLOSED") return true;

    if (this.state === "OPEN") {
      if (this.openedAtMs !== null && nowMs - this.openedAtMs >= this.resetTimeoutMs) {
        this.state = "HALF_OPEN";
        this.halfOpenProbesInFlight = 0;
      } else {
        return false;
      }
    }

    if (this.state === "HALF_OPEN") {
      if (this.halfOpenProbesInFlight < this.halfOpenMaxProbes) {
        this.halfOpenProbesInFlight += 1;
        return true;
      }
      return false;
    }

    return false;
  }

  recordSuccess(): void {
    this.state = "CLOSED";
    this.failureCount = 0;
    this.openedAtMs = null;
    this.halfOpenProbesInFlight = 0;
    this.lastError = null;
  }

  recordFailure(error: unknown, nowMs: number = Date.now()): void {
    const message = error instanceof Error ? error.message : String(error);
    this.lastError = message.slice(0, 200);

    if (this.state === "HALF_OPEN") {
      this.state = "OPEN";
      this.openedAtMs = nowMs;
      this.halfOpenProbesInFlight = 0;
      this.failureCount = this.failureThreshold;
      return;
    }

    this.failureCount += 1;
    if (this.failureCount >= this.failureThreshold) {
      this.state = "OPEN";
      this.openedAtMs = nowMs;
    }
  }

  async execute<T>(fn: () => Promise<T>): Promise<T> {
    if (!this.canExecute()) {
      throw new CircuitBreakerOpenError(this.name);
    }

    try {
      const result = await fn();
      this.recordSuccess();
      return result;
    } catch (error) {
      this.recordFailure(error);
      throw error;
    }
  }

  reset(): void {
    this.recordSuccess();
  }

  getSnapshot(nowMs: number = Date.now()): CircuitBreakerSnapshot {
    // Refresh OPEN -> HALF_OPEN visibility when cooldown elapsed
    if (
      this.state === "OPEN" &&
      this.openedAtMs !== null &&
      nowMs - this.openedAtMs >= this.resetTimeoutMs
    ) {
      this.state = "HALF_OPEN";
      this.halfOpenProbesInFlight = 0;
    }

    return {
      name: this.name,
      state: this.state,
      failureCount: this.failureCount,
      failureThreshold: this.failureThreshold,
      resetTimeoutMs: this.resetTimeoutMs,
      openedAt: this.openedAtMs ? new Date(this.openedAtMs).toISOString() : null,
      lastError: this.lastError,
    };
  }
}

const breakerRegistry = new Map<string, CircuitBreaker>();

export function getCircuitBreaker(
  name: string,
  options?: CircuitBreakerOptions,
): CircuitBreaker {
  let breaker = breakerRegistry.get(name);
  if (!breaker) {
    breaker = new CircuitBreaker(name, options);
    breakerRegistry.set(name, breaker);
  }
  return breaker;
}

export function getAllCircuitBreakerSnapshots(): CircuitBreakerSnapshot[] {
  return [...breakerRegistry.values()].map((b) => b.getSnapshot());
}
