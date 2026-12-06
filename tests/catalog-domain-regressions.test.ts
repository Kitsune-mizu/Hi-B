import assert from "node:assert/strict";
import test from "node:test";
import {
  buildEffectivePriceFilter,
  normalizeCatalogSearch,
  parseCatalogPriceFilter,
} from "../lib/helpers/catalog-query";
import {
  isAdminAssignableOrderStatus,
  isCancellationRestoreStatus,
} from "../lib/constants/order-status";

test("catalog search strips PostgREST filter syntax while preserving unicode words", () => {
  assert.equal(normalizeCatalogSearch('camp, "tent" OR price.gt.0 日本語'), "camp tent OR price gt 0 日本語");
  assert.equal(normalizeCatalogSearch(""), "");
  assert.equal(normalizeCatalogSearch("x".repeat(100)).length, 80);
});

test("catalog price filter rejects malformed and negative input", () => {
  assert.equal(parseCatalogPriceFilter("120.50"), 120.5);
  assert.equal(parseCatalogPriceFilter("0"), 0);
  assert.equal(parseCatalogPriceFilter("-1"), null);
  assert.equal(parseCatalogPriceFilter("12oops"), null);
  assert.equal(parseCatalogPriceFilter("Infinity"), null);
});

test("effective catalog price uses a positive discount before regular price", () => {
  const filter = buildEffectivePriceFilter("gte", 100);
  assert.match(filter, /discount_price\.gt\.0,discount_price\.gte\.100/);
  assert.match(filter, /discount_price\.is\.null,price\.gte\.100/);
  assert.match(filter, /discount_price\.eq\.0,price\.gte\.100/);
});

test("admin order status updates reject user-only and unknown values", () => {
  assert.equal(isAdminAssignableOrderStatus("confirmed"), true);
  assert.equal(isAdminAssignableOrderStatus("canceled_request"), false);
  assert.equal(isAdminAssignableOrderStatus("admin"), false);
  assert.equal(isAdminAssignableOrderStatus(null), false);
});

test("cancellation restore statuses are limited to non-terminal order states", () => {
  assert.equal(isCancellationRestoreStatus("processing"), true);
  assert.equal(isCancellationRestoreStatus("shipped"), true);
  assert.equal(isCancellationRestoreStatus("delivered"), false);
  assert.equal(isCancellationRestoreStatus("cancelled"), false);
  assert.equal(isCancellationRestoreStatus("canceled_request"), false);
});
