import { describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import ExcelJS from "exceljs";

import type { createAdminClient } from "../lib/supabase/server";
import {
  DEFAULT_INVENTORY_THRESHOLDS,
  classifyStockSeverity,
  getGlobalInventoryThresholds,
  inventoryAlertSettingsSchema,
  isMissingRelationError,
  manualStockAdjustmentSchema,
  recordInventoryMovementSafely,
} from "../lib/helpers/inventory-ledger";
import {
  buildEffectivePriceFilter,
  computeProductRelevanceScore,
  computeTrigramSimilarity,
  filterSortAndPaginateCatalog,
  getEffectiveProductPrice,
  normalizeCatalogSearch,
  parseCatalogPage,
  parseCatalogPriceFilter,
  resolveCatalogSort,
  type CatalogProductLike,
} from "../lib/helpers/catalog-query";
import {
  CircuitBreaker,
  CircuitBreakerOpenError,
} from "../lib/resilience/circuit-breaker";
import {
  ExternalTimeoutError,
  fetchWithTimeoutAndRetry,
} from "../lib/resilience/external-fetch";
import {
  claimDueIntegrationJobs,
  computeBackoffSeconds,
  enqueueIntegrationJob,
  failIntegrationJobWithBackoffOrDlq,
  markIntegrationJobCompleted,
  requeueDeadLetterItem,
  type IntegrationDeadLetterRow,
  type IntegrationJobRow,
} from "../lib/resilience/job-queue";
import {
  markOrderPaidIdempotently,
  reconcilePendingStripePayments,
  recordStripeTransactionInitiated,
} from "../lib/payments/reconciliation";
import {
  ALLOWED_ANALYTICS_PRESETS,
  calcDeltaPct,
  getBucketKey,
  parseDateInput,
  resolveAnalyticsDateRange,
} from "../lib/analytics/date-range";
import {
  generateCsvReport,
  generatePdfReport,
  generateXlsxReport,
  maskEmailForReport,
  sanitizeSpreadsheetCell,
} from "../lib/reports/export-generators";

type AdminClient = ReturnType<typeof createAdminClient>;

interface MockDbState {
  alertSettings: {
    low_stock_threshold: number;
    critical_stock_threshold: number;
    notify_out_of_stock: boolean;
  } | null;
  missingRelation?: boolean;
  movements: Array<Record<string, unknown>>;
  jobs: IntegrationJobRow[];
  dlq: IntegrationDeadLetterRow[];
  orders: Array<{
    id: string;
    user_id: string | null;
    order_number: string;
    status: string;
    updated_at?: string;
  }>;
  paymentTransactions: Array<{
    id: string;
    order_id: string;
    provider: string;
    provider_session_id: string | null;
    provider_payment_intent_id?: string | null;
    status: string;
    amount_cents?: number;
    currency?: string;
    last_event_id?: string | null;
    reconciled_at?: string | null;
    last_error?: string | null;
    created_at?: string;
    updated_at?: string;
  }>;
  notifications: Array<Record<string, unknown>>;
}

function createMockAdminSupabase(state: MockDbState): AdminClient {
  const makeBuilder = (table: string) => {
    let op: "select" | "insert" | "update" | "upsert" = "select";
    let payload: unknown = null;
    const filters: Array<(row: Record<string, unknown>) => boolean> = [];
    let limitCount: number | null = null;
    let singleMode: "none" | "maybeSingle" = "none";

    const applyFilters = <T extends Record<string, unknown>>(rows: T[]): T[] => {
      const matched = rows.filter((r) => filters.every((fn) => fn(r)));
      return limitCount !== null ? matched.slice(0, limitCount) : matched;
    };

    const execute = async (): Promise<{
      data: unknown;
      error: { code: string; message: string } | null;
      count?: number;
    }> => {
      if (state.missingRelation) {
        return {
          data: null,
          error: { code: "42P01", message: `relation "${table}" does not exist` },
        };
      }

      if (table === "inventory_alert_settings") {
        const data = state.alertSettings;
        return { data: singleMode === "maybeSingle" ? data : data ? [data] : [], error: null };
      }

      if (table === "inventory_movements") {
        if (op === "insert" && payload && typeof payload === "object") {
          state.movements.push(payload as Record<string, unknown>);
        }
        return { data: payload, error: null };
      }

      if (table === "integration_jobs") {
        if (op === "upsert" && payload && typeof payload === "object") {
          const row = payload as Record<string, unknown>;
          const existing = state.jobs.find((j) => j.idempotency_key === row.idempotency_key);
          if (existing) {
            return { data: null, error: null };
          }
          const created: IntegrationJobRow = {
            id: `job_${state.jobs.length + 1}`,
            job_type: String(row.job_type),
            idempotency_key: String(row.idempotency_key),
            payload: (row.payload as IntegrationJobRow["payload"]) ?? {},
            status: String(row.status ?? "pending"),
            attempts: 0,
            max_attempts: Number(row.max_attempts ?? 3),
            next_run_at: String(row.next_run_at ?? new Date().toISOString()),
            last_error: null,
            created_at: new Date().toISOString(),
          };
          state.jobs.push(created);
          return { data: singleMode === "maybeSingle" ? created : [created], error: null };
        }

        if (op === "select") {
          const matched = applyFilters(state.jobs as unknown as Record<string, unknown>[]);
          return {
            data: singleMode === "maybeSingle" ? (matched[0] ?? null) : matched,
            error: null,
            count: matched.length,
          };
        }

        if (op === "update" && payload && typeof payload === "object") {
          const matched = applyFilters(state.jobs as unknown as Record<string, unknown>[]);
          for (const row of matched) {
            Object.assign(row, payload);
          }
          return {
            data: singleMode === "maybeSingle" ? (matched[0] ?? null) : matched,
            error: null,
          };
        }
      }

      if (table === "integration_dead_letter_queue") {
        if (op === "insert" && payload && typeof payload === "object") {
          const row = payload as Record<string, unknown>;
          const created: IntegrationDeadLetterRow = {
            id: `dlq_${state.dlq.length + 1}`,
            source_job_id: (row.source_job_id as string | null) ?? null,
            job_type: String(row.job_type),
            idempotency_key: String(row.idempotency_key),
            payload: (row.payload as IntegrationDeadLetterRow["payload"]) ?? {},
            attempts: Number(row.attempts ?? 1),
            last_error: String(row.last_error ?? ""),
            resolved_at: null,
            created_at: new Date().toISOString(),
          };
          state.dlq.push(created);
          return { data: created, error: null };
        }

        if (op === "select") {
          const matched = applyFilters(state.dlq as unknown as Record<string, unknown>[]);
          return {
            data: singleMode === "maybeSingle" ? (matched[0] ?? null) : matched,
            error: null,
          };
        }

        if (op === "update" && payload && typeof payload === "object") {
          const matched = applyFilters(state.dlq as unknown as Record<string, unknown>[]);
          for (const row of matched) {
            Object.assign(row, payload);
          }
          return {
            data: singleMode === "maybeSingle" ? (matched[0] ?? null) : matched,
            error: null,
          };
        }
      }

      if (table === "orders") {
        if (op === "update" && payload && typeof payload === "object") {
          const matched = applyFilters(state.orders as unknown as Record<string, unknown>[]);
          for (const row of matched) {
            Object.assign(row, payload);
          }
          return {
            data: singleMode === "maybeSingle" ? (matched[0] ?? null) : matched,
            error: null,
          };
        }
      }

      if (table === "payment_transactions") {
        if (op === "upsert" && payload && typeof payload === "object") {
          const row = payload as Record<string, unknown>;
          const existing = state.paymentTransactions.find(
            (t) => t.provider_session_id === row.provider_session_id,
          );
          if (existing) {
            Object.assign(existing, row);
            return { data: existing, error: null };
          }
          const created = {
            id: `tx_${state.paymentTransactions.length + 1}`,
            order_id: String(row.order_id),
            provider: String(row.provider ?? "stripe"),
            provider_session_id: (row.provider_session_id as string | null) ?? null,
            provider_payment_intent_id: (row.provider_payment_intent_id as string | null) ?? null,
            status: String(row.status ?? "initiated"),
            amount_cents: Number(row.amount_cents ?? 0),
            currency: String(row.currency ?? "USD"),
            created_at: new Date().toISOString(),
          };
          state.paymentTransactions.push(created);
          return { data: created, error: null };
        }

        if (op === "select") {
          const matched = applyFilters(
            state.paymentTransactions as unknown as Record<string, unknown>[],
          );
          return {
            data: singleMode === "maybeSingle" ? (matched[0] ?? null) : matched,
            error: null,
          };
        }

        if (op === "update" && payload && typeof payload === "object") {
          const matched = applyFilters(
            state.paymentTransactions as unknown as Record<string, unknown>[],
          );
          for (const row of matched) {
            Object.assign(row, payload);
          }
          return {
            data: singleMode === "maybeSingle" ? (matched[0] ?? null) : matched,
            error: null,
          };
        }
      }

      if (table === "notifications") {
        if (op === "insert" && payload && typeof payload === "object") {
          state.notifications.push(payload as Record<string, unknown>);
        }
        return { data: payload, error: null };
      }

      return { data: null, error: null };
    };

    const builder = {
      select() {
        if (op !== "insert" && op !== "update" && op !== "upsert") {
          op = "select";
        }
        return builder;
      },
      insert(data: unknown) {
        op = "insert";
        payload = data;
        return builder;
      },
      update(data: unknown) {
        op = "update";
        payload = data;
        return builder;
      },
      upsert(data: unknown) {
        op = "upsert";
        payload = data;
        return builder;
      },
      eq(col: string, val: unknown) {
        filters.push((row) => row[col] === val);
        return builder;
      },
      in(col: string, vals: unknown[]) {
        filters.push((row) => vals.includes(row[col]));
        return builder;
      },
      is(col: string, val: unknown) {
        filters.push((row) => (row[col] ?? null) === val);
        return builder;
      },
      not(col: string, operator: string, val: unknown) {
        if (operator === "is" && val === null) {
          filters.push((row) => row[col] !== null && row[col] !== undefined);
        }
        return builder;
      },
      lte(col: string, val: string) {
        filters.push((row) => String(row[col] ?? "") <= val);
        return builder;
      },
      order() {
        return builder;
      },
      limit(n: number) {
        limitCount = n;
        return builder;
      },
      maybeSingle() {
        singleMode = "maybeSingle";
        return execute();
      },
      then<TResult1 = unknown, TResult2 = never>(
        onfulfilled?: ((value: { data: unknown; error: unknown }) => TResult1 | PromiseLike<TResult1>) | null,
        onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
      ) {
        return execute().then(onfulfilled, onrejected);
      },
    };

    return builder;
  };

  return {
    from: (table: string) => makeBuilder(table),
  } as unknown as AdminClient;
}

describe("1. Inventory Ledger & Critical Stock Thresholds", () => {
  test("classifies out_of_stock, critical, low, and healthy stock severities accurately", () => {
    const thresholds = { lowStockThreshold: 10, criticalStockThreshold: 3, notifyOutOfStock: true };
    assert.equal(classifyStockSeverity(0, thresholds), "out_of_stock");
    assert.equal(classifyStockSeverity(-2, thresholds), "out_of_stock");
    assert.equal(classifyStockSeverity(1, thresholds), "critical");
    assert.equal(classifyStockSeverity(3, thresholds), "critical");
    assert.equal(classifyStockSeverity(4, thresholds), "low");
    assert.equal(classifyStockSeverity(9, thresholds), "low");
    assert.equal(classifyStockSeverity(10, thresholds), "healthy");
    assert.equal(classifyStockSeverity(50, thresholds), "healthy");
  });

  test("validates manual adjustment and threshold schemas while rejecting negative or inconsistent values", () => {
    const validAdj = manualStockAdjustmentSchema.safeParse({
      productId: "11111111-1111-4111-8111-111111111111",
      newStock: 25,
      movementType: "restock",
      reason: "Supplier shipment #42",
    });
    assert.equal(validAdj.success, true);

    const negativeAdj = manualStockAdjustmentSchema.safeParse({
      productId: "11111111-1111-4111-8111-111111111111",
      newStock: -1,
      movementType: "manual_adjustment",
      reason: "Correction",
    });
    assert.equal(negativeAdj.success, false);

    const invalidThresholds = inventoryAlertSettingsSchema.safeParse({
      lowStockThreshold: 5,
      criticalStockThreshold: 8,
      notifyOutOfStock: true,
    });
    assert.equal(invalidThresholds.success, false);
  });

  test("records positive and negative inventory movements, skips zero-delta, and handles missing relations", async () => {
    const state: MockDbState = {
      alertSettings: { low_stock_threshold: 12, critical_stock_threshold: 4, notify_out_of_stock: true },
      movements: [],
      jobs: [],
      dlq: [],
      orders: [],
      paymentTransactions: [],
      notifications: [],
    };
    const db = createMockAdminSupabase(state);

    const thresholds = await getGlobalInventoryThresholds(db);
    assert.equal(thresholds.lowStockThreshold, 12);
    assert.equal(thresholds.criticalStockThreshold, 4);

    // Zero delta should be ignored
    await recordInventoryMovementSafely(db, {
      productId: "prod-1",
      stockBefore: 10,
      stockAfter: 10,
      movementType: "manual_adjustment",
      reason: "No-op",
    });
    assert.equal(state.movements.length, 0);

    // Restock +15
    await recordInventoryMovementSafely(db, {
      productId: "prod-1",
      stockBefore: 10,
      stockAfter: 25,
      movementType: "restock",
      reason: "Batch restock",
      actorId: "admin-1",
    });
    assert.equal(state.movements.length, 1);
    assert.equal(state.movements[0].quantity_delta, 15);
    assert.equal(state.movements[0].stock_before, 10);
    assert.equal(state.movements[0].stock_after, 25);

    // Missing table fallback
    state.missingRelation = true;
    const fallbackThresholds = await getGlobalInventoryThresholds(db);
    assert.deepEqual(fallbackThresholds, DEFAULT_INVENTORY_THRESHOLDS);
    assert.equal(isMissingRelationError({ code: "42P01", message: "relation does not exist" }), true);
  });
});

describe("2. Catalog Search Relevance, Filtering, Sorting & Pagination", () => {
  const sampleProducts: CatalogProductLike[] = [
    {
      id: "p1",
      name: "Neo-Tokyo Mechanical Keyboard",
      brand: "Hikaru",
      category: "Peripherals",
      price: 180,
      discount_price: 150,
      stock: 14,
      description: "Tactile switches with anodized aluminum frame",
      tags: ["keyboard", "cyberpunk"],
      created_at: "2026-12-01T10:00:00Z",
    },
    {
      id: "p2",
      name: "Keyboard Wrist Rest Pro",
      brand: "Hikaru",
      category: "Peripherals",
      price: 45,
      discount_price: null,
      stock: 4,
      description: "Ergonomic memory foam support",
      tags: ["accessory"],
      created_at: "2026-12-02T10:00:00Z",
    },
    {
      id: "p3",
      name: "Akiba Wireless Mouse",
      brand: "Kitsune",
      category: "Peripherals",
      price: 95,
      discount_price: 80,
      stock: 0,
      description: "Ultra-lightweight optical sensor",
      tags: ["mouse"],
      created_at: "2026-12-03T10:00:00Z",
    },
    {
      id: "p4",
      name: "Shibuya Desk Mat XL",
      brand: "Kitsune",
      category: "Desk Setup",
      price: 35,
      discount_price: null,
      stock: 20,
      description: "Micro-weave stitched edge mouse pad",
      tags: ["mat"],
      created_at: "2026-12-04T10:00:00Z",
    },
    {
      id: "p5",
      name: "Cyber Deck Keycap Set",
      brand: "Hikaru",
      category: "Peripherals",
      price: 65,
      discount_price: 55,
      stock: 8,
      description: "PBT dye-sublimated Japanese legends",
      tags: ["keycaps"],
      created_at: "2026-12-05T10:00:00Z",
    },
  ];

  test("normalizes search input, parses prices/pages, and resolves effective prices", () => {
    assert.equal(normalizeCatalogSearch("  keyboard,price.gt.0; DROP "), "keyboard price gt 0 DROP");
    assert.equal(parseCatalogPriceFilter("49.99"), 49.99);
    assert.equal(parseCatalogPriceFilter("-10"), null);
    assert.equal(parseCatalogPriceFilter("abc"), null);
    assert.equal(parseCatalogPage("3"), 3);
    assert.equal(parseCatalogPage("-5"), 1);
    assert.equal(parseCatalogPage(null), 1);

    assert.equal(getEffectiveProductPrice({ price: 100, discount_price: 75 }), 75);
    assert.equal(getEffectiveProductPrice({ price: 100, discount_price: 0 }), 100);
    assert.equal(getEffectiveProductPrice({ price: 100, discount_price: 120 }), 100);
    assert.match(buildEffectivePriceFilter("lte", 100), /discount_price\.lte\.100/);
    assert.equal(resolveCatalogSort(undefined, true), "relevance");
    assert.equal(resolveCatalogSort(undefined, false), "newest");
  });

  test("ranks exact and typo-tolerant trigram matches cleanly", () => {
    assert.equal(computeTrigramSimilarity("keyboard", "keyboard"), 1);
    assert.ok(computeTrigramSimilarity("keyboard", "keybord") > 0.45);

    const exactScore = computeProductRelevanceScore(sampleProducts[0], "Neo-Tokyo Mechanical Keyboard");
    const partialScore = computeProductRelevanceScore(sampleProducts[1], "keyboard");
    const typoScore = computeProductRelevanceScore(sampleProducts[0], "keybord");
    const unrelatedScore = computeProductRelevanceScore(sampleProducts[3], "headset");

    assert.ok(exactScore > partialScore);
    assert.ok(typoScore > 0);
    assert.equal(unrelatedScore, 0);
  });

  test("paginates deterministically without duplicates or skipped items across pages", () => {
    const page1 = filterSortAndPaginateCatalog(sampleProducts, {
      sort: "price-asc",
      page: 1,
      pageSize: 2,
    });
    const page2 = filterSortAndPaginateCatalog(sampleProducts, {
      sort: "price-asc",
      page: 2,
      pageSize: 2,
    });
    const page3 = filterSortAndPaginateCatalog(sampleProducts, {
      sort: "price-asc",
      page: 3,
      pageSize: 2,
    });

    assert.equal(page1.totalCount, 5);
    assert.equal(page1.totalPages, 3);
    const allIds = [...page1.items, ...page2.items, ...page3.items].map((p) => p.id);
    assert.equal(allIds.length, 5);
    assert.equal(new Set(allIds).size, 5);
    // Effective prices sorted ascending: p4 (35), p2 (45), p5 (55), p3 (80), p1 (150)
    assert.deepEqual(allIds, ["p4", "p2", "p5", "p3", "p1"]);

    // Combined filter + out-of-range page clamping
    const filtered = filterSortAndPaginateCatalog(sampleProducts, {
      brand: "Hikaru",
      minPrice: 50,
      maxPrice: 160,
      stock: "in-stock",
      page: 99,
      pageSize: 10,
    });
    assert.equal(filtered.page, 1);
    assert.equal(filtered.totalCount, 2);
    assert.deepEqual(
      filtered.items.map((p) => p.id),
      ["p5", "p1"],
    );
  });
});

describe("3. Resilience: Circuit Breaker, External Timeout & Job Queue / DLQ", () => {
  test("transitions CircuitBreaker CLOSED -> OPEN -> HALF_OPEN -> CLOSED", () => {
    const breaker = new CircuitBreaker("test-service", {
      failureThreshold: 2,
      resetTimeoutMs: 5_000,
      halfOpenMaxProbes: 1,
    });

    const t0 = 1_000_000;
    assert.equal(breaker.canExecute(t0), true);
    breaker.recordFailure(new Error("boom 1"), t0);
    assert.equal(breaker.getSnapshot(t0).state, "CLOSED");

    breaker.recordFailure(new Error("boom 2"), t0 + 100);
    assert.equal(breaker.getSnapshot(t0 + 100).state, "OPEN");
    assert.equal(breaker.canExecute(t0 + 1_000), false);

    // After resetTimeoutMs -> HALF_OPEN allows 1 probe
    assert.equal(breaker.canExecute(t0 + 5_200), true);
    assert.equal(breaker.getSnapshot(t0 + 5_200).state, "HALF_OPEN");
    assert.equal(breaker.canExecute(t0 + 5_200), false);

    // Probe failure re-opens circuit
    breaker.recordFailure(new Error("probe failed"), t0 + 5_300);
    assert.equal(breaker.getSnapshot(t0 + 5_300).state, "OPEN");

    // Next cooldown -> HALF_OPEN -> success closes circuit
    assert.equal(breaker.canExecute(t0 + 10_500), true);
    breaker.recordSuccess();
    assert.equal(breaker.getSnapshot(t0 + 10_500).state, "CLOSED");
    assert.equal(breaker.getSnapshot(t0 + 10_500).failureCount, 0);
  });

  test("fetchWithTimeoutAndRetry aborts slow requests, retries idempotent 503s, and blocks non-idempotent retries", async () => {
    const originalFetch = globalThis.fetch;

    try {
      // 1. Timeout enforcement
      globalThis.fetch = ((_url: string | URL | Request, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            const err = new Error("The operation was aborted");
            err.name = "TimeoutError";
            reject(err);
          });
        })) as typeof fetch;

      await assert.rejects(
        () =>
          fetchWithTimeoutAndRetry(
            "https://example.test/slow",
            {},
            { timeoutMs: 120, idempotent: false, context: "slow-test" },
          ),
        ExternalTimeoutError,
      );

      // 2. Idempotent retry succeeds on 3rd attempt
      let calls = 0;
      globalThis.fetch = (async () => {
        calls += 1;
        if (calls < 3) {
          return new Response("Service Unavailable", { status: 503 });
        }
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }) as typeof fetch;

      const res = await fetchWithTimeoutAndRetry(
        "https://example.test/flaky",
        {},
        {
          timeoutMs: 1_000,
          idempotent: true,
          maxAttempts: 3,
          baseDelayMs: 50,
          circuitBreakerName: "test-flaky-breaker",
        },
      );
      assert.equal(res.status, 200);
      assert.equal(calls, 3);

      // 3. Non-idempotent POST does not retry
      let postCalls = 0;
      globalThis.fetch = (async () => {
        postCalls += 1;
        return new Response("Bad Gateway", { status: 502 });
      }) as typeof fetch;

      const postRes = await fetchWithTimeoutAndRetry(
        "https://example.test/charge",
        { method: "POST" },
        { timeoutMs: 1_000, idempotent: false, maxAttempts: 3, baseDelayMs: 50 },
      );
      assert.equal(postRes.status, 502);
      assert.equal(postCalls, 1);

      // 4. Open circuit breaker throws CircuitBreakerOpenError immediately
      const openBreaker = new CircuitBreaker("opened-svc", { failureThreshold: 1 });
      openBreaker.recordFailure(new Error("down"));
      await assert.rejects(() => openBreaker.execute(async () => "ok"), CircuitBreakerOpenError);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  test("job queue enforces idempotency, worker lock exclusivity, exponential backoff, DLQ, and requeue", async () => {
    assert.equal(computeBackoffSeconds(0, 30, 3600), 30);
    assert.equal(computeBackoffSeconds(2, 30, 3600), 120);
    assert.equal(computeBackoffSeconds(10, 30, 3600), 3600);

    const state: MockDbState = {
      alertSettings: null,
      movements: [],
      jobs: [],
      dlq: [],
      orders: [],
      paymentTransactions: [],
      notifications: [],
    };
    const db = createMockAdminSupabase(state);

    const first = await enqueueIntegrationJob(db, {
      jobType: "stripe_reconciliation",
      idempotencyKey: "reconcile:cs_test_1",
      payload: { orderId: "ord_1", sessionId: "cs_test_1" },
      maxAttempts: 2,
    });
    const duplicate = await enqueueIntegrationJob(db, {
      jobType: "stripe_reconciliation",
      idempotencyKey: "reconcile:cs_test_1",
      payload: { orderId: "ord_1", sessionId: "cs_test_1" },
      maxAttempts: 2,
    });
    assert.equal(first.queued, true);
    assert.equal(duplicate.queued, true);
    assert.equal(state.jobs.length, 1);

    // Concurrent worker claims: first worker claims the job, second gets empty array
    const [workerA, workerB] = await Promise.all([
      claimDueIntegrationJobs(db, "stripe_reconciliation", 5),
      claimDueIntegrationJobs(db, "stripe_reconciliation", 5),
    ]);
    assert.equal(workerA.length, 1);
    assert.equal(workerB.length, 0);

    // 1st failure -> rescheduled with backoff
    const retryRes = await failIntegrationJobWithBackoffOrDlq(db, workerA[0], "Stripe timeout");
    assert.equal(retryRes.movedToDlq, false);
    assert.ok(retryRes.nextRunAt !== null);
    assert.equal(state.jobs[0].status, "pending");
    assert.equal(state.jobs[0].attempts, 1);

    // 2nd failure -> moved to DLQ
    const dlqRes = await failIntegrationJobWithBackoffOrDlq(db, state.jobs[0], "Stripe 503");
    assert.equal(dlqRes.movedToDlq, true);
    assert.equal(state.jobs[0].status, "dead_letter");
    assert.equal(state.dlq.length, 1);

    // Requeue DLQ item resets source job to pending
    const requeued = await requeueDeadLetterItem(db, state.dlq[0].id, "admin-99");
    assert.equal(requeued.ok, true);
    assert.equal(state.jobs[0].status, "pending");
    assert.equal(state.jobs[0].attempts, 0);
    assert.ok(state.dlq[0].resolved_at !== null);

    // Completing job marks status completed
    await markIntegrationJobCompleted(db, state.jobs[0].id);
    assert.equal(state.jobs[0].status, "completed");
  });
});

describe("4. Payment Reconciliation & Webhook Idempotency", () => {
  test("transitions pending order once, ignores duplicate webhooks, and protects cancelled orders", async () => {
    const state: MockDbState = {
      alertSettings: null,
      movements: [],
      jobs: [],
      dlq: [],
      orders: [
        { id: "ord_pending", user_id: "usr_1", order_number: "HB-1001", status: "pending" },
        { id: "ord_cancelled", user_id: "usr_2", order_number: "HB-1002", status: "cancelled" },
      ],
      paymentTransactions: [],
      notifications: [],
    };
    const db = createMockAdminSupabase(state);

    await recordStripeTransactionInitiated(db, {
      orderId: "ord_pending",
      sessionId: "cs_test_pending",
      amountCents: 15000,
      currency: "usd",
    });
    assert.equal(state.paymentTransactions.length, 1);
    assert.equal(state.paymentTransactions[0].status, "initiated");

    // First confirmation transitions order + creates 1 notification
    const firstConfirm = await markOrderPaidIdempotently(db, {
      orderId: "ord_pending",
      sessionId: "cs_test_pending",
      paymentIntentId: "pi_123",
      eventId: "evt_1",
      source: "webhook",
    });
    assert.equal(firstConfirm.transitioned, true);
    assert.equal(state.orders[0].status, "confirmed");
    assert.equal(state.paymentTransactions[0].status, "paid");
    assert.equal(state.notifications.length, 1);

    // Duplicate webhook delivery must not create duplicate notification
    const duplicateConfirm = await markOrderPaidIdempotently(db, {
      orderId: "ord_pending",
      sessionId: "cs_test_pending",
      paymentIntentId: "pi_123",
      eventId: "evt_1",
      source: "webhook",
    });
    assert.equal(duplicateConfirm.transitioned, false);
    assert.equal(state.notifications.length, 1);

    // Cancelled order must never be overwritten to confirmed
    const cancelledAttempt = await markOrderPaidIdempotently(db, {
      orderId: "ord_cancelled",
      sessionId: "cs_test_cancelled",
      source: "reconciliation",
    });
    assert.equal(cancelledAttempt.transitioned, false);
    assert.equal(state.orders[1].status, "cancelled");
  });

  test("reconcilePendingStripePayments confirms paid sessions and marks expired sessions", async () => {
    const originalFetch = globalThis.fetch;
    const prevKey = process.env.STRIPE_SECRET_KEY;
    process.env.STRIPE_SECRET_KEY = "sk_test_mock_key";

    try {
      const state: MockDbState = {
        alertSettings: null,
        movements: [],
        jobs: [],
        dlq: [],
        orders: [
          { id: "ord_a", user_id: "usr_a", order_number: "HB-2001", status: "pending" },
          { id: "ord_b", user_id: "usr_b", order_number: "HB-2002", status: "pending" },
        ],
        paymentTransactions: [
          {
            id: "tx_a",
            order_id: "ord_a",
            provider: "stripe",
            provider_session_id: "cs_paid_a",
            status: "initiated",
          },
          {
            id: "tx_b",
            order_id: "ord_b",
            provider: "stripe",
            provider_session_id: "cs_exp_b",
            status: "pending",
          },
        ],
        notifications: [],
      };
      const db = createMockAdminSupabase(state);

      globalThis.fetch = (async (url: string | URL | Request) => {
        const u = String(url);
        if (u.includes("cs_paid_a")) {
          return new Response(
            JSON.stringify({
              id: "cs_paid_a",
              status: "complete",
              payment_status: "paid",
              payment_intent: "pi_a",
            }),
            { status: 200 },
          );
        }
        return new Response(
          JSON.stringify({
            id: "cs_exp_b",
            status: "expired",
            payment_status: "unpaid",
          }),
          { status: 200 },
        );
      }) as typeof fetch;

      const summary = await reconcilePendingStripePayments(db, { limit: 10 });
      assert.equal(summary.checked, 2);
      assert.equal(summary.confirmed, 1);
      assert.equal(summary.expired, 1);
      assert.equal(summary.errors, 0);
      assert.equal(state.orders[0].status, "confirmed");
      assert.equal(state.orders[1].status, "pending");
      assert.equal(state.paymentTransactions[1].status, "expired");
    } finally {
      globalThis.fetch = originalFetch;
      if (prevKey === undefined) delete process.env.STRIPE_SECRET_KEY;
      else process.env.STRIPE_SECRET_KEY = prevKey;
    }
  });
});

describe("5. Analytics Date Ranges & CSV / XLSX / PDF Export Generators", () => {
  test("resolves presets, custom ranges, bucket keys, and percentage deltas", () => {
    assert.ok(ALLOWED_ANALYTICS_PRESETS.includes("last_30d"));
    assert.equal(parseDateInput("2026-02-30"), null);
    assert.ok(parseDateInput("2026-12-09") instanceof Date);

    const customRange = resolveAnalyticsDateRange("custom", "2026-12-10", "2026-12-01");
    assert.equal(customRange.granularity, "day");
    assert.ok(customRange.start <= customRange.end);

    assert.equal(getBucketKey(new Date(2026, 11, 9, 14, 30), "hour"), "2026-12-09T14");
    assert.equal(getBucketKey(new Date(2026, 11, 9, 14, 30), "day"), "2026-12-09");
    assert.equal(getBucketKey(new Date(2026, 11, 9, 14, 30), "month"), "2026-12");

    assert.equal(calcDeltaPct(150, 100), 50);
    assert.equal(calcDeltaPct(50, 0), 100);
    assert.equal(calcDeltaPct(0, 0), 0);
  });

  test("neutralizes CSV formula injection and escapes commas, quotes, and newlines", () => {
    assert.equal(sanitizeSpreadsheetCell("=SUM(A1:A5)"), "'=SUM(A1:A5)");
    assert.equal(sanitizeSpreadsheetCell("+cmd|' /C calc'!A0"), "'+cmd|' /C calc'!A0");
    assert.equal(sanitizeSpreadsheetCell("-10+20"), "'-10+20");
    assert.equal(sanitizeSpreadsheetCell("@evil"), "'@evil");
    assert.equal(sanitizeSpreadsheetCell(42), 42);

    const csvBuf = generateCsvReport({
      headers: ["Order ID", "Customer", "Notes"],
      rows: [
        ["HB-01", "Alice, Jr.", '=HYPERLINK("http://evil.test")'],
        ["HB-02", 'Bob "The Builder"', "Line 1\nLine 2"],
      ],
    });
    const text = csvBuf.toString("utf8");
    assert.ok(text.startsWith("\uFEFF"));
    assert.ok(text.includes('"Alice, Jr."'));
    assert.ok(text.includes('"\'=HYPERLINK(""http://evil.test"")"'));
    assert.ok(text.includes('"Bob ""The Builder"""'));
    assert.ok(text.includes('"Line 1\nLine 2"'));
  });

  test("generates valid XLSX and PDF buffers for both populated and empty datasets", async () => {
    const input = {
      title: "SALES TRANSACTIONS",
      subtitle: "Revenue & Order Audit",
      periodLabel: "DEC 01 - DEC 10, 2026",
      generatedAt: "2026-12-10 17:00 UTC",
      sheetName: "Transactions/2026",
      headers: ["Order", "Email", "Formula", "Total"],
      rows: [
        ["HB-100", maskEmailForReport("priya@example.com"), "=1+1", 199.5],
        ["HB-101", maskEmailForReport(null), "Normal", 89.0],
      ],
      summaryPairs: [
        ["Total Orders", 2],
        ["Gross Revenue", "$288.50"],
      ] as Array<[string, string | number]>,
    };

    const xlsxBuf = await generateXlsxReport(input);
    assert.equal(xlsxBuf[0], 0x50);
    assert.equal(xlsxBuf[1], 0x4b);

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(xlsxBuf as unknown as ExcelJS.Buffer);
    assert.ok(wb.getWorksheet("Summary"));
    const dataSheet = wb.getWorksheet("Transactions_2026");
    assert.ok(dataSheet);
    assert.equal(dataSheet?.getRow(2).getCell(2).value, "pr***@example.com");
    assert.equal(dataSheet?.getRow(2).getCell(3).value, "'=1+1");

    const pdfBuf = generatePdfReport(input);
    assert.equal(pdfBuf.subarray(0, 5).toString("ascii"), "%PDF-");

    // Empty dataset support
    const emptyPdf = generatePdfReport({ ...input, rows: [] });
    assert.equal(emptyPdf.subarray(0, 5).toString("ascii"), "%PDF-");
  });
});

describe("6. Admin & Cron Route Authorization Guards", () => {
  test("new admin inventory, export, reconciliation, and cron routes enforce server-side auth guards", () => {
    const root = process.cwd();
    const adminRoutes = [
      "app/api/admin/inventory/route.ts",
      "app/api/admin/inventory/adjust/route.ts",
      "app/api/admin/inventory/settings/route.ts",
      "app/api/admin/analytics/export/route.ts",
      "app/api/admin/reconcile-payments/route.ts",
    ];

    for (const relPath of adminRoutes) {
      const fullPath = path.join(root, relPath);
      assert.equal(fs.existsSync(fullPath), true, `Missing admin route: ${relPath}`);
      const src = fs.readFileSync(fullPath, "utf8");
      assert.match(
        src,
        /requireAdminApiSession|getTrustedUserRole|isAdmin|Forbidden|Unauthorized/,
        `${relPath} must enforce admin role verification`,
      );
    }

    const cronPath = path.join(root, "app/api/cron/reconcile-payments/route.ts");
    assert.equal(fs.existsSync(cronPath), true, "Missing cron reconcile route");
    const cronSrc = fs.readFileSync(cronPath, "utf8");
    assert.match(cronSrc, /CRON_SECRET|authorization/i, "Cron route must verify secret header");
  });
});