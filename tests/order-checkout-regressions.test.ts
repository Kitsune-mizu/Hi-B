import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  calculateCheckoutQuote,
  getCheckoutUnitPrice,
} from "../lib/helpers/checkout-pricing";

const source = (relativePath: string) =>
  readFile(new URL(relativePath, import.meta.url), "utf8");

function extractFunction(sql: string, name: string): string {
  const body = sql.match(
    new RegExp(
      `create or replace function public\\.${name}\\([\\s\\S]*?as \\$\\$([\\s\\S]*?)\\$\\$;`,
      "i",
    ),
  )?.[1];
  assert.ok(body, `${name}() was not found`);
  return body;
}

test("checkout preview preserves discount, tax, shipping, and free-shipping rules", () => {
  assert.equal(getCheckoutUnitPrice(100, 75), 75);
  assert.equal(getCheckoutUnitPrice(100, 0), 100);
  assert.equal(getCheckoutUnitPrice(100, 125), 100);
  assert.throws(() => getCheckoutUnitPrice(100, -1), /Invalid product discount/);

  assert.deepEqual(calculateCheckoutQuote(50, "standard"), {
    subtotal: 50,
    taxAmount: 4,
    shippingCost: 10.99,
    totalPrice: 64.99,
  });
  assert.deepEqual(calculateCheckoutQuote(50, "express"), {
    subtotal: 50,
    taxAmount: 4,
    shippingCost: 24.99,
    totalPrice: 78.99,
  });
  assert.deepEqual(calculateCheckoutQuote(100, "express"), {
    subtotal: 100,
    taxAmount: 8,
    shippingCost: 0,
    totalPrice: 108,
  });
});

test("checkout summary follows the selected shipping method", async () => {
  const content = await source("../components/checkout/checkout-content.tsx");
  const form = await source("../components/checkout/checkout-form.tsx");

  assert.match(content, /calculateCheckoutQuote\(subtotal, shippingMethod\)/);
  assert.match(form, /onShippingMethodChange\(shippingMethod\)/);
});

test("checkout action delegates order pricing and writes to the atomic RPC", async () => {
  const action = await source("../app/actions/orders.ts");

  assert.match(action, /rpc\(\s*"create_order_from_cart"/);
  assert.doesNotMatch(action, /params\.(?:totalPrice|items)/);
  assert.doesNotMatch(action, /\.from\("orders"\)\s*\.insert/);
  assert.doesNotMatch(action, /\.from\("order_items"\)\s*\.insert/);
  assert.doesNotMatch(action, /\.from\("products"\)\s*\.update/);
});

test("checkout transaction derives its inputs from the authenticated cart and locks stock", async () => {
  const migration = await source("../script/sql/16_atomic_order_checkout.sql");
  const createOrder = extractFunction(migration, "create_order_from_cart");

  assert.match(createOrder, /auth\.uid\(\)/);
  assert.match(createOrder, /from public\.cart c\s+join public\.products p/i);
  assert.match(createOrder, /for update of c, p/i);
  assert.match(createOrder, /private\.validate_price/);
  assert.match(createOrder, /private\.validate_stock/);
  assert.match(createOrder, /p\.discount_price/);
  assert.match(createOrder, /p\.is_active/);
  assert.match(createOrder, /insert into public\.orders/i);
  assert.match(createOrder, /insert into public\.order_items/i);
  assert.match(createOrder, /set stock = stock -/i);
  assert.match(createOrder, /delete from public\.cart/i);
  assert.match(createOrder, /v_tax_rate numeric := 8/i);
  assert.match(createOrder, /when v_subtotal >= 100 then 0/i);
  assert.match(createOrder, /then 10\.99/i);
  assert.match(createOrder, /else 24\.99/i);
  assert.match(createOrder, /private\.validate_price\(v_total_price\)/);
  assert.doesNotMatch(
    migration.slice(0, migration.indexOf("returns jsonb")),
    /p_(?:total|price|quantity|items)/i,
  );
});

test("customer order writes are restricted while admin workflow remains allowed", async () => {
  const migration = await source("../script/sql/16_atomic_order_checkout.sql");
  const adminStatusRoute = await source("../app/api/admin/orders/[id]/status/route.ts");
  const adminDeleteRoute = await source("../app/api/admin/orders/[id]/route.ts");

  assert.match(migration, /alter table public\.orders enable row level security/i);
  assert.match(migration, /alter table public\.order_items enable row level security/i);

  for (const table of ["orders", "order_items"]) {
    for (const operation of ["insert", "update", "delete"]) {
      assert.match(
        migration,
        new RegExp(
          `on public\\.${table} as restrictive for ${operation}[\\s\\S]*?private\\.is_admin_safe\\(\\)`,
          "i",
        ),
      );
    }

    assert.match(
      migration,
      new RegExp(
        `create policy "${table === "orders" ? "orders" : "order_items"}_admin"[\\s\\S]*?for all[\\s\\S]*?private\\.is_admin_safe\\(\\)`,
        "i",
      ),
    );
  }

  assert.match(migration, /revoke insert, update, delete on public\.orders from public, anon/i);
  assert.match(migration, /revoke insert, update, delete on public\.order_items from public, anon/i);
  assert.match(migration, /create policy "orders_read_own"[\s\S]*?for select[\s\S]*?user_id = auth\.uid\(\)/i);
  assert.match(migration, /create policy "order_items_read_own"[\s\S]*?for select[\s\S]*?orders\.user_id = auth\.uid\(\)/i);
  assert.match(adminStatusRoute, /\.from\("orders"\)\s*\.update/);
  assert.match(adminDeleteRoute, /\.from\("orders"\)\s*\.delete/);
});

test("cancel requests use the owner- and status-checked RPC", async () => {
  const route = await source("../app/api/orders/[id]/cancel-request/route.ts");
  const migration = await source("../script/sql/16_atomic_order_checkout.sql");
  const cancelFunction = extractFunction(migration, "request_order_cancellation");

  assert.match(route, /rpc\(\s*"request_order_cancellation"/);
  assert.match(cancelFunction, /auth\.uid\(\)/);
  assert.match(cancelFunction, /user_id = v_user_id/i);
  assert.match(cancelFunction, /for update/i);
  assert.match(cancelFunction, /status not in \('pending', 'confirmed'\)/i);
  assert.match(cancelFunction, /status = 'canceled_request'/i);
});

test("checkout migration is atomic and leaves signup/admin provisioning untouched", async () => {
  const migration = await source("../script/sql/16_atomic_order_checkout.sql");
  const readme = await source("../script/sql/README.md");

  assert.match(migration.trimStart(), /^--[\s\S]*?begin;/i);
  assert.match(migration.trimEnd(), /commit;$/i);
  assert.doesNotMatch(migration, /private\.handle_new_user/);
  assert.match(migration, /pg_catalog\.pg_policies/);
  assert.match(migration, /Unreviewed policy/);
  assert.match(readme, /script\/sql2\/[\s\S]*not\s+supported by this migration/i);
});

test("checkout retries are idempotent and only consume captured cart rows", async () => {
  const migration = await source("../script/sql/16_atomic_order_checkout.sql");
  const createOrder = extractFunction(migration, "create_order_from_cart");
  const action = await source("../app/actions/orders.ts");
  const form = await source("../components/checkout/checkout-form.tsx");

  assert.match(migration, /p_notes text,\s*p_idempotency_key uuid/i);
  assert.match(createOrder, /checkout_idempotency_key = p_idempotency_key/i);
  assert.match(createOrder, /'created', false/);
  assert.match(createOrder, /'created', true/);
  assert.match(migration, /unique index if not exists orders_user_checkout_idempotency_key/i);
  assert.match(migration, /revoke all on function public\.create_order_from_cart\([^)]*uuid\)[\s\S]*?to authenticated/i);
  assert.match(migration, /Legacy six-argument checkout RPC exists/);
  assert.match(createOrder, /perform 1\s+from public\.users\s+where id = v_user_id\s+for update/i);
  assert.match(createOrder, /'cart_id', v_item\.cart_id/i);
  assert.match(createOrder, /using jsonb_to_recordset\(v_items\).*?where c\.id = item\.cart_id/is);
  assert.doesNotMatch(createOrder, /delete from public\.cart\s+where user_id/i);
  assert.match(action, /p_idempotency_key:\s*params\.idempotencyKey/);
  assert.match(action, /if \(!order\.created\)/);
  assert.match(form, /sessionStorage\.setItem/);
  assert.match(form, /cartSignature/);
});

test("cart mutations serialize with checkout and detect consumed rows", async () => {
  const migration = await source("../script/sql/16_atomic_order_checkout.sql");
  const cartActions = await source("../app/actions/cart.ts");

  assert.match(migration, /create trigger serialize_cart_user_writes\s+before insert or update or delete on public\.cart\s+for each statement/i);
  assert.match(migration, /from public\.users\s+where id = v_user_id\s+for update/i);
  assert.match(cartActions, /Your cart changed during checkout/);
  assert.match(cartActions, /\.select\("id"\)\s*\.maybeSingle\(\)/);
});

test("approved cancellation restores stock only for newly deducted orders", async () => {
  const migration = await source("../script/sql/16_atomic_order_checkout.sql");
  const restoreStock = migration.match(
    /create or replace function private\.restore_order_stock_on_cancellation\(\)([\s\S]*?)\$\$;/i,
  )?.[1];

  assert.ok(restoreStock);
  assert.match(restoreStock, /old\.status = 'canceled_request'/);
  assert.match(restoreStock, /new\.status = 'cancelled'/);
  assert.match(restoreStock, /old\.stock_deducted_at is not null/);
  assert.match(restoreStock, /old\.stock_restored_at is null/);
  assert.match(restoreStock, /new\.stock_restored_at := now\(\)/);
  assert.match(migration, /when \(old\.status = 'canceled_request' and new\.status = 'cancelled'\)/i);
  assert.match(
    extractFunction(migration, "create_order_from_cart"),
    /p_idempotency_key,\s*now\(\)/i,
  );
});

test("new invoices use the persisted order breakdown and total", async () => {
  const invoice = await source("../app/api/orders/[id]/invoice/route.ts");

  assert.match(invoice, /order\.subtotal != null/);
  assert.match(invoice, /Number\(order\.tax_amount\)/);
  assert.match(invoice, /Number\(order\.shipping_amount\)/);
  assert.match(invoice, /Number\(order\.total_price\)/);
  assert.doesNotMatch(invoice, /item\.products\?\.tax_rate/);
  assert.doesNotMatch(invoice, /order\.shipping\s*\?\?/);
  assert.match(invoice, /Recorded Order Total/);
});

test("migration failure and recovery require verified transactional execution", async () => {
  const migration = await source("../script/sql/16_atomic_order_checkout.sql");
  const readme = await source("../script/sql/README.md");

  assert.match(migration.trimStart(), /^--[\s\S]*?begin;/i);
  assert.match(migration.trimEnd(), /commit;$/i);
  assert.match(migration, /raise exception[\s\S]*?Unreviewed policy/);
  assert.match(readme, /forced-failure rollback in a disposable staging database/i);
  assert.match(readme, /repository does not configure a migration runner/i);
});
