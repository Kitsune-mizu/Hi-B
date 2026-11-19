import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = new URL("../", import.meta.url);
const source = (relativePath: string) =>
  readFile(new URL(relativePath, root), "utf8");

async function getPublicTablesAndViews(): Promise<Set<string>> {
  const migrationDirectory = new URL("supabase/migrations/", root);
  const files = await readdir(migrationDirectory);
  const migrations = await Promise.all(
    files
      .filter((file) => file.endsWith(".sql"))
      .map((file) => source(`supabase/migrations/${file}`)),
  );
  const sql = migrations.join("\n");
  return new Set([
    ...sql.matchAll(/create\s+table\s+public\.(\w+)/gi),
    ...sql.matchAll(/create\s+(?:or\s+replace\s+)?view\s+public\.(\w+)/gi),
  ].map((match) => match[1]));
}

test("literal application table queries exist in the clean schema", async () => {
  const appRoots = ["app", "lib", "components", "hooks"];
  const referencedTables = new Set<string>();

  async function visit(directory: string): Promise<void> {
    const entries = await readdir(new URL(`${directory}/`, root), {
      withFileTypes: true,
    });

    for (const entry of entries) {
      const relativePath = path.posix.join(directory, entry.name);
      if (entry.isDirectory()) {
        await visit(relativePath);
      } else if (/\.(?:ts|tsx|js|jsx)$/.test(entry.name)) {
        const content = await source(relativePath);
        for (const match of content.matchAll(
          /\.from\(\s*["']([A-Za-z_]\w*)["']/g,
        )) {
          referencedTables.add(match[1]);
        }
      }
    }
  }

  await Promise.all(appRoots.map(visit));
  const schemaObjects = await getPublicTablesAndViews();
  const missing = [...referencedTables]
    .filter((table) => !schemaObjects.has(table))
    .sort();

  assert.deepEqual(missing, []);
});

test("session validation reads email verification time from Supabase Auth", async () => {
  const authActions = await source("app/actions/auth-actions.ts");
  const validation = authActions.match(
    /export async function validateUserSession[\s\S]*?export async function checkVerificationStatus/,
  )?.[0];

  assert.ok(validation);
  assert.match(validation, /\.select\("role, name"\)/);
  assert.doesNotMatch(validation, /\.select\([^)]*email_confirmed_at/);
  assert.match(validation, /authUser\.user\.email_confirmed_at/);
});

test("signup and admin provisioning keep role assignment trusted", async () => {
  const authActions = await source("app/actions/auth-actions.ts");
  const trustedFunctions = await source(
    "supabase/migrations/20261119090300_trusted_functions_and_triggers.sql",
  );

  assert.match(authActions, /role:\s*'customer'/);
  assert.match(trustedFunctions, /new\.role := 'customer'/);
  assert.match(
    trustedFunctions,
    /current_setting\('hibi\.role_change_authorized', true\)/,
  );
  assert.match(trustedFunctions, /create or replace function public\.provision_user/i);
  assert.match(
    trustedFunctions,
    /revoke all on function public\.provision_user\(uuid, text, text\)\s+from public, anon, authenticated/i,
  );
  assert.match(
    trustedFunctions,
    /grant execute on function public\.provision_user\(uuid, text, text\) to service_role/i,
  );
});

test("notification preferences preserve NULL and partial update semantics", async () => {
  const action = await source("app/actions/notification-preferences.ts");
  const migration = await source(
    "supabase/migrations/20261119090200_account_support_tables.sql",
  );

  assert.match(action, /email_new_order: boolean \| null/);
  assert.match(action, /email_frequency:[\s\S]*\| null/);
  assert.match(action, /communication_language: string \| null/);
  assert.match(action, /hasOwnProperty\.call\(updates, key\)/);
  assert.match(action, /safeUpdates\[key\] = value/);
  assert.match(action, /insert\(\{ user_id: user\.id, \.\.\.safeUpdates \}\)/);
  assert.match(action, /insertError\?\.code === "23505"/);

  const preferences = migration.match(
    /create table public\.notification_settings\s*\(([\s\S]*?)\n\);/i,
  )?.[1];
  assert.ok(preferences);

  for (const field of [
    "email_new_order",
    "email_promotional",
    "app_new_order",
    "app_promotional",
    "push_orders",
    "push_promotions",
    "email_frequency",
    "newsletter_subscribed",
    "communication_language",
  ]) {
    const declaration = preferences.match(
      new RegExp(`^\\s*${field}\\s+[^,\\n]+`, "im"),
    )?.[0];
    assert.ok(declaration, `${field} is present`);
    assert.doesNotMatch(declaration, /\bnot null\b|\bdefault\b/i);
  }
});

test("security audit writes use the trusted server-only path", async () => {
  const audit = await source("lib/helpers/security-audit.ts");
  const sharedHelpers = await source("lib/helpers/security-helpers.ts");

  assert.match(audit, /import "server-only"/);
  assert.match(audit, /createAdminClient\(\)\.from\("audit_logs"\)\.insert/);
  assert.match(audit, /if \(error\)\s*\{\s*throw new Error/);
  assert.doesNotMatch(sharedHelpers, /\.from\("audit_logs"\)/);
});

test("invoices use persisted product names and recorded totals", async () => {
  const invoice = await source("app/api/orders/[id]/invoice/route.ts");

  assert.match(invoice, /product_name_snapshot/);
  assert.match(
    invoice,
    /item\.product_name_snapshot \|\| item\.products\?\.name/,
  );
  assert.match(invoice, /Number\(order\.total_price\)\.toFixed\(2\)/);
  assert.match(invoice, /Recorded Order Total/);
});

test("payment settings and API use the canonical compatibility view", async () => {
  const settings = await source("app/account/settings/page.tsx");
  const paymentApi = await source("app/api/payment-methods/route.ts");
  const trustedFunctions = await source(
    "supabase/migrations/20261119090300_trusted_functions_and_triggers.sql",
  );

  assert.match(settings, /\.from\("saved_payment_methods"\)/);
  assert.match(paymentApi, /\.from\("saved_payment_methods"\)/);
  for (const column of [
    "card_number",
    "card_holder",
    "card_brand",
    "expiry_date",
  ]) {
    assert.match(trustedFunctions, new RegExp(`\\b${column}\\b`));
  }
});

test("Realtime tables used by the app are included in the publication", async () => {
  const migration = await source(
    "supabase/migrations/20261119090400_rls_and_grants.sql",
  );
  const realtimeHooks = await source("lib/hooks/use-realtime.ts");

  assert.match(realtimeHooks, /table:\s*"orders"/);
  assert.match(realtimeHooks, /table:\s*"notifications"/);
  assert.match(migration, /alter publication supabase_realtime add table public\.orders/i);
  assert.match(
    migration,
    /alter publication supabase_realtime add table public\.notifications/i,
  );
});

test("clean checkout RPC prices the authenticated cart and persists snapshots", async () => {
  const migration = await source(
    "supabase/migrations/20261119090500_atomic_checkout.sql",
  );
  const checkout = migration.match(
    /create or replace function public\.create_order_from_cart\(([\s\S]*?)\)\s*returns jsonb([\s\S]*?)\$\$;/i,
  );

  assert.ok(checkout);
  assert.equal(checkout[1].split(",").length, 7);
  assert.match(checkout[2], /auth\.uid\(\)/);
  assert.match(checkout[2], /checkout_idempotency_key = p_idempotency_key/i);
  assert.match(checkout[2], /for update of c, p/i);
  assert.match(checkout[2], /private\.validate_price/);
  assert.match(checkout[2], /private\.validate_stock/);
  assert.match(checkout[2], /product_name_snapshot/);
  assert.match(checkout[2], /where c\.id = item\.cart_id/i);
  assert.doesNotMatch(checkout[1], /p_(?:total|price|quantity|items)/i);
  assert.match(migration, /revoke all on function public\.create_order_from_cart/i);
  assert.match(migration, /grant execute on function public\.create_order_from_cart/i);
});

test("clean schema restricts order writes and restores stock once on approval", async () => {
  const checkout = await source(
    "supabase/migrations/20261119090500_atomic_checkout.sql",
  );
  const policies = await source(
    "supabase/migrations/20261119090400_rls_and_grants.sql",
  );

  assert.match(policies, /alter table public\.orders enable row level security/i);
  assert.match(policies, /alter table public\.order_items enable row level security/i);
  assert.match(policies, /grant select on public\.orders to authenticated/i);
  assert.doesNotMatch(
    policies,
    /grant [^;]*insert[^;]* on public\.orders to authenticated/i,
  );
  assert.doesNotMatch(
    policies,
    /grant [^;]*insert[^;]* on public\.order_items to authenticated/i,
  );
  assert.match(checkout, /old\.status = 'canceled_request'/);
  assert.match(checkout, /new\.status = 'cancelled'/);
  assert.match(checkout, /old\.stock_restored_at is null/);
  assert.match(checkout, /new\.stock_restored_at := now\(\)/);
});
