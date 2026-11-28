import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  calculateCheckoutQuote,
  getCheckoutUnitPrice,
} from "../lib/helpers/checkout-pricing";

const source = (relativePath: string) =>
  readFile(new URL(relativePath, import.meta.url), "utf8");

function extractFunction(sql: string, name: string, schema = "public"): string {
  const body = sql.match(
    new RegExp(
      "create or replace function " + schema + "\\." + name + "\\([\\s\\S]*?as \\$\\$([\\s\\S]*?)\\$\\$;",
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
  const migration = await source("../supabase/migrations/20261119090500_atomic_checkout.sql");
  const createOrder = extractFunction(migration, "create_order_from_cart");

  assert.match(createOrder, /auth\.uid\(\)/);
  assert.match(createOrder, /from public\.cart as c\s+join public\.products as p/i);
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
  const migration = await source("../supabase/migrations/20261119090500_atomic_checkout.sql");
  const policies = await source("../supabase/migrations/20261119090400_rls_and_grants.sql");
  const adminStatusRoute = await source("../app/api/admin/orders/[id]/status/route.ts");
  const adminDeleteRoute = await source("../app/api/admin/orders/[id]/route.ts");

  assert.match(policies, /alter table public\.orders enable row level security/i);
  assert.match(policies, /alter table public\.order_items enable row level security/i);
  assert.match(policies, /orders_read_owner_or_admin[\s\S]*?user_id = auth\.uid\(\)/i);
  assert.match(policies, /order_items_read_owner_or_admin[\s\S]*?o\.user_id = auth\.uid\(\)/i);
  assert.doesNotMatch(policies, /grant [^;]*insert[^;]* on public\.orders to authenticated/i);
  assert.doesNotMatch(policies, /grant [^;]*insert[^;]* on public\.order_items to authenticated/i);
  assert.match(adminStatusRoute, /\.from\("orders"\)\s*\.update/);
  assert.match(adminDeleteRoute, /\.from\("orders"\)\s*\.delete/);
});

test("cancel requests use the owner- and status-checked RPC", async () => {
  const route = await source("../app/api/orders/[id]/cancel-request/route.ts");
  const migration = await source("../supabase/migrations/20261119090500_atomic_checkout.sql");
  const cancelFunction = extractFunction(migration, "request_order_cancellation");

  assert.match(route, /rpc\(\s*"request_order_cancellation"/);
  assert.match(cancelFunction, /auth\.uid\(\)/);
  assert.match(cancelFunction, /user_id = v_user_id/i);
  assert.match(cancelFunction, /for update/i);
  assert.match(cancelFunction, /status not in \('pending', 'confirmed'\)/i);
  assert.match(cancelFunction, /status = 'canceled_request'/i);
});

test("checkout migration is separate from signup/admin provisioning", async () => {
  const migration = await source("../supabase/migrations/20261119090500_atomic_checkout.sql");
  const trustedFunctions = await source("../supabase/migrations/20261119090300_trusted_functions_and_triggers.sql");
  const baselineReadme = await source("../script/database/README.md");

  assert.doesNotMatch(migration, /private\.handle_new_user/);
  assert.doesNotMatch(migration, /cron\.schedule\s*\(/i);
  assert.match(trustedFunctions, /provision_user/i);
  assert.match(baselineReadme, /tidak memasang scheduler/i);
});

test("checkout retries are idempotent and only consume captured cart rows", async () => {
  const migration = await source("../supabase/migrations/20261119090500_atomic_checkout.sql");
  const core = await source("../supabase/migrations/20261119090100_core_tables.sql");
  const createOrder = extractFunction(migration, "create_order_from_cart");
  const action = await source("../app/actions/orders.ts");
  const form = await source("../components/checkout/checkout-form.tsx");

  assert.match(migration, /p_notes text,\s*p_idempotency_key uuid/i);
  assert.match(createOrder, /checkout_idempotency_key = p_idempotency_key/i);
  assert.match(createOrder, /'created', false/);
  assert.match(createOrder, /'created', true/);
  assert.match(core, /create unique index (?:if not exists )?orders_user_checkout_idempotency_key/i);
  assert.match(
    migration,
    /revoke all on function public\.create_order_from_cart\([\s\S]*?\)\s+from public, anon, service_role/i,
  );
  assert.match(migration, /grant execute on function public\.create_order_from_cart/i);
  assert.match(
    createOrder,
    /perform 1\s+from public\.users as u\s+where u\.id = v_user_id\s+for update/i,
  );
  assert.match(createOrder, /'cart_id', v_item\.cart_id/i);
  assert.match(
    createOrder,
    /using jsonb_to_recordset\(v_items\)[\s\S]*?where c\.id = item\.cart_id/i,
  );
  assert.doesNotMatch(createOrder, /delete from public\.cart\s+where user_id/i);
  assert.match(action, /p_idempotency_key:\s*params\.idempotencyKey/);
  assert.match(action, /if \(!order\.created\)/);
  assert.match(form, /sessionStorage\.setItem/);
  assert.match(form, /cartSignature/);
});

test("cart mutations serialize with checkout and detect consumed rows", async () => {
  const migration = await source("../supabase/migrations/20261119090500_atomic_checkout.sql");
  const cartActions = await source("../app/actions/cart.ts");

  assert.match(migration, /create trigger serialize_cart_user_writes\s+before insert or update or delete on public\.cart\s+for each statement/i);
  assert.match(
    migration,
    /from public\.users as u\s+where u\.id = v_user_id\s+for update/i,
  );
  assert.match(cartActions, /Your cart changed during checkout/);
  assert.match(cartActions, /\.select\("id"\)\s*\.maybeSingle\(\)/);
});

test("approved cancellation restores stock only for newly deducted orders", async () => {
  const migration = await source("../supabase/migrations/20261119090500_atomic_checkout.sql");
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

test("migration documentation records forward-only production migration rules", async () => {
  const readme = await source("../supabase/README.md");

  assert.match(readme, /Jangan menghapus, menggabungkan, mengganti nama, atau mengedit migration yang sudah applied/i);
  assert.match(readme, /npx supabase db push --dry-run --remote/i);
  assert.match(readme, /20261128002422_remove_unused_database_tables\.sql/i);
});


function extractFunctionDefinition(sql: string, name: string, schema = "public"): string {
  const def = sql.match(
    new RegExp(
      `create or replace function ${schema}\\.${name}\\([\\s\\S]*?as (\\$\\$|\\$function\\$)[\\s\\S]*?\\1;`,
      "i",
    ),
  )?.[0];
  assert.ok(def, `${schema}.${name}() definition was not found`);
  return def;
}

test("public order RPCs are SECURITY INVOKER wrappers around private implementations", async () => {
  const sql = await source("../script/database/04_atomic_checkout.sql");
  const createImpl = extractFunctionDefinition(sql, "create_order_from_cart_impl", "private");
  const cancelImpl = extractFunctionDefinition(sql, "request_order_cancellation_impl", "private");
  assert.match(createImpl, /security definer/i);
  assert.match(createImpl, /set search_path = pg_catalog, pg_temp/i);
  assert.match(cancelImpl, /security definer/i);
  assert.match(cancelImpl, /set search_path = pg_catalog, pg_temp/i);

  const checkout = extractFunctionDefinition(sql, "create_order_from_cart", "public");
  const cancel = extractFunctionDefinition(sql, "request_order_cancellation", "public");
  assert.match(checkout, /security invoker/i);
  assert.match(checkout, /set search_path = pg_catalog, pg_temp/i);
  assert.ok(checkout.includes("private.create_order_from_cart_impl"));
  assert.match(cancel, /security invoker/i);
  assert.match(cancel, /set search_path = pg_catalog, pg_temp/i);
  assert.ok(cancel.includes("private.request_order_cancellation_impl"));
});

test("canonical baseline 05_atomic_checkout matches checkout contract and idempotency", async () => {
  const checkoutSql = await source("../script/database/04_atomic_checkout.sql");
  const createOrder = extractFunction(checkoutSql, "create_order_from_cart_impl", "private");

  assert.match(createOrder, /auth\.uid\(\)/);
  assert.match(createOrder, /from public\.cart as c\s+join public\.products as p/i);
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
});
