import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  classifyError,
  isAuthRetryableError,
  isNetworkFailure,
  isTransientBackendError,
  retryIdempotentOperation,
} from "../lib/errors/error-classifier";
import {
  buildSafePublicError,
  logClassifiedError,
  resetErrorLogDeduplication,
  sanitizeLogData,
} from "../lib/errors/error-logger";
import {
  classifiedErrorResponse,
  createSafeApiErrorPayload,
  ERROR_CODES,
  mapErrorCodeToActionCode,
} from "../lib/server-action-response";
import {
  formatErrorMessage,
  supabaseOperation,
} from "../lib/supabase/utils";

const source = (relativePath: string) =>
  readFile(new URL(relativePath, import.meta.url), "utf8");

test("classifies local ECONNREFUSED and fetch failed errors without exposing IP/port", () => {
  const cause = Object.assign(
    new Error("connect ECONNREFUSED 127.0.0.1:54321"),
    { code: "ECONNREFUSED", errno: -4078, address: "127.0.0.1", port: 54321 },
  );
  const fetchError = new TypeError("fetch failed", { cause });

  const classified = classifyError(fetchError);

  assert.equal(classified.category, "NETWORK_ERROR");
  assert.equal(classified.code, "CONNECTION_REFUSED");
  assert.equal(classified.httpStatus, 503);
  assert.equal(classified.isTransient, true);
  assert.equal(classified.isRetryable, true);
  assert.equal(classified.requiresLogin, false);
  assert.equal(isNetworkFailure(fetchError), true);
  assert.equal(isTransientBackendError(fetchError), true);

  assert.doesNotMatch(classified.userMessage, /127\.0\.0\.1|54321|ECONNREFUSED|TypeError/i);
  assert.equal(
    classified.userMessage,
    "Unable to reach the server. Please check your connection or try again shortly.",
  );
});

test("classifies deployment/production network & upstream errors (DNS, timeout, 502/503/504)", () => {
  const dnsError = new TypeError("fetch failed", {
    cause: Object.assign(new Error("getaddrinfo ENOTFOUND xyz.supabase.co"), {
      code: "ENOTFOUND",
    }),
  });
  const classifiedDns = classifyError(dnsError);
  assert.equal(classifiedDns.category, "NETWORK_ERROR");
  assert.equal(classifiedDns.code, "DNS_LOOKUP_FAILED");
  assert.equal(classifiedDns.isTransient, true);

  const timeoutError = Object.assign(new Error("Connect Timeout Error"), {
    code: "UND_ERR_CONNECT_TIMEOUT",
  });
  const classifiedTimeout = classifyError(timeoutError);
  assert.equal(classifiedTimeout.category, "NETWORK_ERROR");
  assert.equal(classifiedTimeout.code, "REQUEST_TIMEOUT");
  assert.equal(classifiedTimeout.httpStatus, 504);
  assert.equal(classifiedTimeout.isTransient, true);

  const gatewayError = { status: 503, message: "Service Unavailable" };
  const classifiedGateway = classifyError(gatewayError);
  assert.equal(classifiedGateway.category, "SUPABASE_ERROR");
  assert.equal(classifiedGateway.code, "SUPABASE_UNAVAILABLE");
  assert.equal(classifiedGateway.httpStatus, 503);
  assert.equal(classifiedGateway.isTransient, true);
});

test("distinguishes AuthRetryableFetchError from genuine session expiration", () => {
  const retryableAuthErr = Object.assign(new Error("fetch failed"), {
    name: "AuthRetryableFetchError",
    status: 0,
    __isAuthError: true,
  });

  const classifiedRetryable = classifyError(retryableAuthErr);
  assert.equal(classifiedRetryable.category, "SUPABASE_ERROR");
  assert.equal(classifiedRetryable.code, "SUPABASE_AUTH_RETRYABLE");
  assert.equal(classifiedRetryable.isTransient, true);
  assert.equal(classifiedRetryable.requiresLogin, false);
  assert.equal(isAuthRetryableError(retryableAuthErr), true);

  const expiredErr = Object.assign(
    new Error("Invalid Refresh Token: Refresh Token Not Found"),
    { name: "AuthApiError", status: 400, __isAuthError: true },
  );

  const classifiedExpired = classifyError(expiredErr);
  assert.equal(classifiedExpired.category, "AUTH_ERROR");
  assert.equal(classifiedExpired.code, "SESSION_EXPIRED");
  assert.equal(classifiedExpired.isTransient, false);
  assert.equal(classifiedExpired.requiresLogin, true);
  assert.equal(isAuthRetryableError(expiredErr), false);
});

test("classifies non-network application and PostgREST errors accurately", () => {
  const notFound = classifyError({ code: "PGRST116", message: "No rows found" });
  assert.equal(notFound.category, "APPLICATION_ERROR");
  assert.equal(notFound.code, "NOT_FOUND");
  assert.equal(notFound.httpStatus, 404);
  assert.equal(notFound.isTransient, false);

  const forbidden = classifyError({
    code: "42501",
    message: "new row violates row-level security policy",
  });
  assert.equal(forbidden.category, "APPLICATION_ERROR");
  assert.equal(forbidden.code, "PERMISSION_DENIED");
  assert.equal(forbidden.httpStatus, 403);

  const conflict = classifyError({
    code: "23505",
    message: "duplicate key value violates unique constraint",
  });
  assert.equal(conflict.category, "APPLICATION_ERROR");
  assert.equal(conflict.code, "CONFLICT");
  assert.equal(conflict.httpStatus, 409);

  const validation = classifyError(
    Object.assign(new Error("Invalid input"), { name: "ZodError" }),
  );
  assert.equal(validation.category, "APPLICATION_ERROR");
  assert.equal(validation.code, "VALIDATION_ERROR");
  assert.equal(validation.httpStatus, 400);
});

test("sanitizes sensitive fields, suppresses stack traces in production, and deduplicates logs", () => {
  const originalEnv = process.env.NODE_ENV;
  resetErrorLogDeduplication();

  try {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";

    const sanitized = sanitizeLogData({
      password: "super-secret-password",
      access_token: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.payload12345.sig12345",
      authorization: "Bearer secret_bearer_token_123",
      cookie: "sb-local-auth-token=secret",
      email: "user@example.com",
      endpoint: "http://127.0.0.1:54321/auth/v1/user",
      nested: {
        refreshToken: "refresh-secret",
        safeFlag: true,
      },
    }) as Record<string, unknown>;

    assert.equal(sanitized.password, "[REDACTED]");
    assert.equal(sanitized.access_token, "[REDACTED]");
    assert.equal(sanitized.authorization, "[REDACTED]");
    assert.equal(sanitized.cookie, "[REDACTED]");
    assert.equal(sanitized.email, "[REDACTED]");
    assert.equal(sanitized.endpoint, "[INTERNAL_ENDPOINT]/auth/v1/user");
    assert.equal(
      (sanitized.nested as Record<string, unknown>).refreshToken,
      "[REDACTED]",
    );
    assert.equal((sanitized.nested as Record<string, unknown>).safeFlag, true);

    const rawError = new Error(
      "connect ECONNREFUSED 127.0.0.1:54321 with Bearer secret_token_abc",
    );
    const first = logClassifiedError(rawError, {
      context: "test:dedupe",
      dedupeWindowMs: 5000,
      silent: true,
    });

    assert.ok(first.logEntry);
    assert.equal(first.logEntry.technical?.stack, undefined);
    assert.doesNotMatch(first.logEntry.technical?.message ?? "", /127\.0\.0\.1:54321/);
    assert.doesNotMatch(first.logEntry.technical?.message ?? "", /secret_token_abc/);

    // Duplicate within dedupeWindowMs should be suppressed
    const second = logClassifiedError(rawError, {
      context: "test:dedupe",
      dedupeWindowMs: 5000,
      silent: true,
    });
    assert.equal(second.logEntry, null);
  } finally {
    (process.env as Record<string, string | undefined>).NODE_ENV = originalEnv;
    resetErrorLogDeduplication();
  }
});

test("retries strictly idempotent operations with bounded attempts and never retries non-idempotent ones", async () => {
  let idempotentAttempts = 0;
  const data = await retryIdempotentOperation(
    async () => {
      idempotentAttempts += 1;
      if (idempotentAttempts < 3) {
        throw new TypeError("fetch failed");
      }
      return { ok: true };
    },
    { idempotent: true, maxAttempts: 3, baseDelayMs: 50, maxDelayMs: 100 },
  );

  assert.deepEqual(data, { ok: true });
  assert.equal(idempotentAttempts, 3);

  // Non-idempotent supabaseOperation must execute only once
  let nonIdempotentAttempts = 0;
  const mutationResult = await supabaseOperation(
    async () => {
      nonIdempotentAttempts += 1;
      return {
        data: null,
        error: new TypeError("fetch failed"),
      };
    },
    "Insert order failed",
  );

  assert.equal(mutationResult.success, false);
  assert.equal(nonIdempotentAttempts, 1);
  assert.equal(mutationResult.error?.category, "NETWORK_ERROR");
  assert.doesNotMatch(formatErrorMessage(mutationResult.error), /fetch failed/i);

  // Idempotent supabaseOperation recovers on transient error
  let readAttempts = 0;
  const readResult = await supabaseOperation(
    async () => {
      readAttempts += 1;
      if (readAttempts < 2) {
        return { data: null, error: new TypeError("fetch failed") };
      }
      return { data: ["item-1"], error: null };
    },
    "Fetch products failed",
    { idempotent: true, maxAttempts: 2 },
  );

  assert.equal(readResult.success, true);
  assert.deepEqual(readResult.data, ["item-1"]);
  assert.equal(readAttempts, 2);
});

test("API and Server Action error builders return safe 503 payloads without leaking internal messages", () => {
  const rawInternalError = new TypeError(
    "fetch failed: connect ECONNREFUSED 127.0.0.1:54321",
  );

  const publicSafe = buildSafePublicError(rawInternalError);
  assert.equal(publicSafe.status, 503);
  assert.equal(publicSafe.body.code, "CONNECTION_REFUSED");
  assert.equal(publicSafe.body.category, "NETWORK_ERROR");
  assert.equal(publicSafe.body.retryable, true);
  assert.equal(publicSafe.body.requiresLogin, false);
  assert.doesNotMatch(JSON.stringify(publicSafe.body), /127\.0\.0\.1|54321|ECONNREFUSED/);

  const apiPayload = createSafeApiErrorPayload(rawInternalError, "test:api", {
    silent: true,
  });
  assert.equal(apiPayload.status, 503);
  assert.equal(apiPayload.body.error, publicSafe.body.error);

  const actionResp = classifiedErrorResponse(rawInternalError, "test:action");
  assert.equal(actionResp.success, false);
  if (!actionResp.success) {
    assert.equal(actionResp.code, "CONNECTION_REFUSED");
    assert.equal(
      mapErrorCodeToActionCode("CONNECTION_REFUSED"),
      ERROR_CODES.NETWORK_ERROR,
    );
  }
});

test("architectural resilience safeguards are wired across middleware, auth context, boundaries, and public routes", async () => {
  const middlewareSrc = await source("../lib/supabase/middleware.ts");
  assert.match(middlewareSrc, /isTransientAuthOutage\s*&&\s*hasSessionCookie/);
  assert.match(middlewareSrc, /x-hibi-service-status/);

  const authContextSrc = await source("../contexts/auth-context.tsx");
  assert.match(authContextSrc, /serviceUnavailable/);
  assert.match(authContextSrc, /retryAuth/);
  assert.match(authContextSrc, /isTransientBackendError/);

  const appErrorSrc = await source("../app/error.tsx");
  const globalErrorSrc = await source("../app/global-error.tsx");
  const notFoundSrc = await source("../app/not-found.tsx");
  assert.match(appErrorSrc, /HibiErrorView/);
  assert.match(globalErrorSrc, /HibiErrorView/);
  assert.match(notFoundSrc, /HibiErrorView/);

  const homePageSrc = await source("../app/page.tsx");
  assert.match(homePageSrc, /retryIdempotentOperation/);
  assert.match(homePageSrc, /catalogNotice/);

  const productsApiSrc = await source("../app/api/products/route.ts");
  assert.match(productsApiSrc, /createSafeApiErrorPayload/);
});