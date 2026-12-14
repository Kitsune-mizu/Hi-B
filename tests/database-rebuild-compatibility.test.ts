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
    ...sql.matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?public\.(\w+)/gi),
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

test("sign-in validates email verification using Supabase Auth", async () => {
  const authActions = await source("app/actions/auth-actions.ts");

  const signIn = authActions.match(
    /export async function signInUser\([\s\S]*?(?=\nexport async function checkVerificationStatus)/,
  )?.[0];

  assert.ok(signIn);
  assert.match(signIn, /supabase\.auth\.signInWithPassword\(/);
  assert.match(signIn, /const freshUser = authData\.user/);
  assert.doesNotMatch(signIn, /auth\.admin\.listUsers\(\)/);
  assert.match(signIn, /freshUser\.email_confirmed_at/);
  assert.match(signIn, /if \(!isEmailVerified\)/);
  assert.match(signIn, /\.select\("role, device_link_required"\)/);
  assert.doesNotMatch(signIn, /\.select\([^)]*email_confirmed_at/);
});

test("customer login enforces a single active session without revoking admin sessions", async () => {
  const authActions = await source("app/actions/auth-actions.ts");
  const signIn = authActions.match(
    /export async function signInUser\([\s\S]*?(?=\nexport async function checkVerificationStatus)/,
  )?.[0];

  assert.ok(signIn);
  assert.match(
    signIn,
    /if \(userProfile\.role === USER_ROLES\.CUSTOMER\)[\s\S]*?supabase\.auth\.signOut\(\{\s*scope: "others",\s*\}\)/,
  );
  assert.match(signIn, /activity_type: "session_revoke_others"/);
  assert.match(signIn, /reason: "new_customer_login"/);
  assert.match(signIn, /supabase\.auth\.signOut\(\{ scope: "local" \}\)/);
  assert.doesNotMatch(signIn, /supabase\.auth\.signOut\(\);/);

  const adminLogin = signIn.slice(
    signIn.indexOf("if (userProfile.role !== USER_ROLES.ADMIN)"),
  );
  assert.doesNotMatch(adminLogin, /scope: "others"/);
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

test("customer deletion reservations block signup before Auth creation", async () => {
  const authActions = await source("app/actions/auth-actions.ts");
  const signUp = authActions.match(
    /export async function signUpUser\([\s\S]*?(?=\nasync function recordPasswordChangeHistory)/,
  )?.[0];

  assert.ok(signUp);
  const reservationLookup = signUp.indexOf(
    '.from("customer_account_deletion_audit")',
  );
  const createAuthUser = signUp.indexOf("auth.admin.createUser");
  assert.ok(reservationLookup >= 0 && createAuthUser > reservationLookup);
  assert.match(
    signUp,
    /\.in\("status", \["pending", "completed"\]\)/,
  );
  assert.match(
    signUp,
    /reservationError[\s\S]*?deletion_reservation_lookup_failed/,
  );
  assert.match(
    signUp,
    /CUSTOMER_DELETED_EMAIL_RESERVED[\s\S]*?deleted_email_reserved/,
  );
});

test("customer account deletion creates pending audit before Auth deletion", async () => {
  const accountSettings = await source("app/actions/account-settings.ts");
  const deletion = accountSettings.match(
    /export async function executeCustomerAccountDeletion\([\s\S]*?(?=\n\})/,
  )?.[0];

  assert.ok(deletion);
  const auditInsert = deletion.indexOf(
    '.from("customer_account_deletion_audit")',
  );
  const authDelete = deletion.indexOf("auth.admin.deleteUser");
  assert.ok(auditInsert >= 0 && authDelete > auditInsert);
  assert.match(deletion, /status:\s*"pending"/);
  assert.match(deletion, /status:\s*"failed"/);
  assert.match(deletion, /failure_code:\s*"auth_delete_failed"/);
  assert.match(deletion, /status:\s*"completed"/);
  assert.match(deletion, /deleted_at:\s*new Date\(\)\.toISOString\(\)/);
  assert.match(deletion, /user_id:\s*null/);
  assert.match(deletion, /deletedUserId:\s*session\.user\.id/);
});

test("customer deletion audit migration and baseline enforce permanent reservations", async () => {
  const migration = await source(
    "supabase/migrations/20261214120512_customer_account_deletion_audit.sql",
  );
  const baseline = await source("script/database/hibi_database_baseline.sql");
  const databaseTypes = await source("lib/database-types.ts");

  for (const sql of [migration, baseline]) {
    assert.match(sql, /customer_account_deletion_audit/);
    assert.match(sql, /customer_account_deletion_reservation_idx/);
    assert.match(sql, /customer_account_deletion_requested_at_idx/);
    assert.match(sql, /lower\(btrim\(normalized_email\)\)/);
    assert.match(sql, /status in \('pending', 'completed'\)/);
    assert.match(sql, /alter table public\.customer_account_deletion_audit enable row level security/i);
    assert.match(
      sql,
      /revoke all on table[\s\S]*?public\.customer_account_deletion_audit[\s\S]*?from public, anon, authenticated, service_role/i,
    );
    assert.match(
      sql,
      sql === migration
        ? /grant select, insert, update on table public\.customer_account_deletion_audit/i
        : /grant select, insert, update on public\.customer_account_deletion_audit/i,
    );
    assert.match(sql, /security definer/i);
    assert.match(sql, /set search_path = pg_catalog, pg_temp/i);
    assert.match(sql, /before insert or update of email on auth\.users/i);
  }

  assert.match(migration, /from public\.auth_logs/);
  assert.match(migration, /metadata ->> 'initiatedBy'/);
  assert.match(migration, /not exists[\s\S]*?from auth\.users as active_user/);
  assert.match(migration, /select\s*null,\s*candidate\.email/i);
  assert.match(migration, /candidate\.normalized_email,\s*'completed'/i);
  assert.match(databaseTypes, /customer_account_deletion_audit:/);
});

test("notification settings schema keeps preference columns nullable", async () => {
  const migration = await source(
    "supabase/migrations/20261119090200_account_support_tables.sql",
  );


  const preferences = migration.match(
    /create table (?:if not exists )?public\.notification_settings\s*\(([\s\S]*?)\n\);/i,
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

test("authentication activity logs use the trusted server-side path", async () => {
  const authValidation = await source("app/actions/auth-validation.ts");

  assert.match(authValidation, /^"use server";/);
  assert.match(authValidation, /createAdminClient\(\)/);
  assert.match(authValidation, /\.from\("auth_logs"\)\s*\.insert/);
  assert.match(authValidation, /activity_type: type/);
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
  const settings = await source("app/account/payment-methods/page.tsx");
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


test("canonical script/database baseline contains all application tables and views", async () => {
  const scriptDir = new URL("script/database/", root);
  const files = await readdir(scriptDir);
  const sqlFiles = files.filter((f) => f.endsWith(".sql")).sort();

  for (const expected of ["hibi_database_baseline.sql"]) {
    assert.ok(sqlFiles.includes(expected), `Missing baseline file: ${expected}`);
  }

  const scripts = await Promise.all(
    sqlFiles.map((file) => source(`script/database/${file}`)),
  );
  const allSql = scripts.join("\n");
  const baselineObjects = new Set([
    ...allSql.matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?public\.(\w+)/gi),
    ...allSql.matchAll(/create\s+(?:or\s+replace\s+)?view\s+public\.(\w+)/gi),
  ].map((match) => match[1]));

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
  const missing = [...referencedTables]
    .filter((table) => !baselineObjects.has(table))
    .sort();

  assert.deepEqual(missing, [], `Tables referenced by app missing from script/database/: ${missing.join(", ")}`);
});

test("canonical baseline user_profile_entries schema and RLS match requirements", async () => {
  const schema = await source("script/database/hibi_database_baseline.sql");
  const rls = await source("script/database/hibi_database_baseline.sql");

  assert.match(schema, /create table (?:if not exists )?public\.user_profile_entries/i);
  assert.match(schema, /entry_type\s+text\s+not\s+null\s+check\s*\(\s*entry_type\s+in\s*\(\s*'name'\s*,\s*'phone'\s*,\s*'address'\s*\)\s*\)/i);
  assert.match(schema, /is_primary\s+boolean\s+not\s+null\s+default\s+false/i);
  assert.match(schema, /idx_user_profile_entries_user_id/i);
  assert.match(schema, /user_profile_entries_user_type_primary_idx/i);
  assert.match(schema, /user_profile_entries_one_primary_address/i);

  assert.match(rls, /alter table public\.user_profile_entries\s+enable row level security/i);
  assert.match(rls, /grant select,\s*insert,\s*update,\s*delete on public\.user_profile_entries to authenticated/i);
  assert.match(rls, /user_id\s*=\s*(?:auth\.uid\(\)|\(\s*select\s+auth\.uid\(\)\s*\))/i);
});

test("canonical baseline saved_payment_methods view and write trigger match requirements", async () => {
  const functions = await source("script/database/hibi_database_baseline.sql");
  const schema = await source("script/database/hibi_database_baseline.sql");
  const rls = await source("script/database/hibi_database_baseline.sql");

  assert.match(functions, /create (?:or replace )?view public\.saved_payment_methods/i);
  assert.match(functions, /with\s*\(\s*security_invoker\s*=\s*true\s*\)/i);

  assert.match(functions, /create or replace function private\.write_saved_payment_methods_view/i);
  assert.match(functions, /create trigger saved_payment_methods_write/i);
  assert.match(functions, /instead of insert or update or delete on public\.saved_payment_methods/i);

  assert.match(schema, /create table (?:if not exists )?public\.payment_methods/i);
  assert.match(schema, /method_type\s+text\s+not\s+null/i);
  assert.ok(schema.includes("card_last_four ~ '^[0-9]{4}$'"));
  assert.match(schema, /card_number\s+text\s+generated always as/i);
  assert.match(schema, /card_holder\s+text\s+generated always as/i);
  assert.match(schema, /card_brand\s+text\s+generated always as/i);
  assert.match(schema, /expiry_date\s+text\s+generated always as/i);
  assert.match(schema, /payment_methods_one_default_per_user/i);

  assert.match(rls, /grant select,\s*insert,\s*update,\s*delete on public\.saved_payment_methods to authenticated/i);
  assert.doesNotMatch(rls, /grant all on public\.payment_methods to authenticated/i);
  assert.doesNotMatch(rls, /grant select,\s*insert,\s*update,\s*delete on public\.payment_methods to authenticated;/i);
});

test("canonical baseline checkout RPC prices cart and locks stock", async () => {
  const checkout = await source("script/database/hibi_database_baseline.sql");
  assert.match(checkout, /create or replace function public\.create_order_from_cart\(([\s\S]*?)\)\s*returns jsonb/i);
  assert.match(checkout, /auth\.uid\(\)/);
  assert.match(checkout, /checkout_idempotency_key = p_idempotency_key/i);
  assert.match(checkout, /for update of c, p/i);
  assert.match(checkout, /private\.validate_price/);
  assert.match(checkout, /private\.validate_stock/);
  assert.match(checkout, /product_name_snapshot/);
  assert.match(checkout, /create or replace function public\.request_order_cancellation/i);
  assert.match(checkout, /create or replace function private\.restore_order_stock_on_cancellation/i);
  assert.match(checkout, /create trigger restore_order_stock_on_cancellation/i);
});

test("canonical baseline defines cleanup helpers without enabling cron", async () => {
  const cron = await source("script/database/optional/cleanup_unverified_functions.sql");
  const optInCron = await source("script/database/optional/enable_unverified_cleanup_cron.sql");

  assert.match(cron, /create or replace function private\.cleanup_expired_unverified_users/i);
  assert.match(cron, /au\.email_confirmed_at is null/i);
  assert.match(cron, /au\.created_at < now\(\) - interval '5 minutes'/i);
  assert.match(cron, /pu\.role = 'admin'/i);

  assert.doesNotMatch(cron, /create extension.*pg_cron/i);
  assert.doesNotMatch(cron, /cron\.schedule\s*\(/i);

  assert.match(optInCron, /create extension if not exists pg_cron/i);
  assert.match(optInCron, /cron\.schedule\s*\(/i);
  assert.match(optInCron, /cleanup-unverified-users/i);
});

test("maintenance reset scripts are safely scoped and do not drop pg_cron extension", async () => {
  const resetCron = await source("script/database/maintenance/00_reset_pg_cron.sql");
  const resetPublic = await source("script/database/maintenance/01_reset_public_and_auth.sql");

  assert.doesNotMatch(resetCron, /drop extension [^;]*pg_cron/i);
  assert.match(resetCron, /WHERE jobname IN \('cleanup-unverified-users', 'hibi_cleanup_unverified_users'\)/i);
  assert.doesNotMatch(resetCron, /SELECT jobid FROM cron\.job'/i);

  assert.match(resetPublic, /MANUAL DESTRUCTIVE SCRIPT/i);
  assert.match(resetPublic, /DROP SCHEMA IF EXISTS public CASCADE/i);
});

test("canonical baseline review_authors is an invoker view over a restricted public-author helper", async () => {
  const functions = await source("script/database/hibi_database_baseline.sql");
  const rls = await source("script/database/hibi_database_baseline.sql");
  const types = await source("lib/database-types.ts");
  const productPage = await source("app/products/[slug]/page.tsx");

  const helperStart = functions.indexOf("create or replace function private.get_public_review_authors()");
  assert.notEqual(helperStart, -1);
  const helperEnd = functions.indexOf("$function$;", helperStart);
  assert.notEqual(helperEnd, -1);
  const helper = functions.slice(helperStart, helperEnd + "$function$;".length);
  assert.match(helper, /security definer/i);
  assert.match(helper, /set search_path = pg_catalog, pg_temp/i);
  assert.match(helper, /is_anonymous = false/i);
  assert.doesNotMatch(helper, /email|phone|address|role/i);

  const viewStart = functions.indexOf("create or replace view public.review_authors");
  assert.notEqual(viewStart, -1);
  const viewEnd = functions.indexOf(";", viewStart);
  const view = functions.slice(viewStart, viewEnd + 1);
  assert.match(view, /security_invoker = true/i);
  assert.match(view, /security_barrier = true/i);
  assert.ok(view.includes("private.get_public_review_authors()"));
  assert.ok(functions.includes("alter view public.review_authors owner to postgres"));
  assert.ok(rls.includes("grant select on public.review_authors"));
  assert.ok(rls.includes("grant usage on schema private to authenticated"));
  assert.match(types, /(?:"review_authors"|\breview_authors)\s*:/);
  assert.ok(productPage.includes('.from("review_authors")'));
  assert.doesNotMatch(productPage, /users:user_id\s*\(\s*id\s*,\s*name\s*\)/);
});

test("atomic profile address and security RPCs exist in the rebuild baseline", async () => {
  const schema = await source("script/database/hibi_database_baseline.sql");
  const functions = await source("script/database/hibi_database_baseline.sql");
  const types = await source("lib/database-types.ts");

  assert.match(schema, /create unique index if not exists user_profile_entries_one_primary_address/i);
  assert.match(functions, /create or replace function public\.save_profile_address/i);
  assert.match(functions, /create or replace function public\.set_primary_profile_address/i);
  assert.match(functions, /create or replace function public\.delete_profile_address/i);
  assert.match(functions, /create or replace function public\.record_auth_security_attempt/i);
  assert.match(functions, /grant execute on function public\.record_auth_security_attempt/i);
  assert.match(types, /save_profile_address:/);
  assert.match(types, /set_primary_profile_address:/);
  assert.match(types, /delete_profile_address:/);
  assert.match(types, /record_auth_security_attempt:/);
});


test("canonical baseline synchronizes operational notifications across administrator modes", async () => {
  const baseline = await source("script/database/hibi_database_baseline.sql");
  const migration = await source("supabase/migrations/20261213064928_admin_operator_notifications_parity.sql");

  for (const policy of [
    "notifications_owner_read",
    "notifications_owner_or_admin_insert",
    "notifications_owner_or_admin_update",
    "notifications_owner_or_admin_delete",
  ]) {
    const pattern = new RegExp(
      `create policy "${policy}"[\\s\\S]*?private\\.is_admin_or_operator_safe\\(\\)`,
      "i",
    );
    assert.match(migration, pattern);
    assert.match(baseline, pattern);
  }

  for (const sql of [migration, baseline]) {
    assert.match(sql, /create or replace function private\.sync_admin_notifications_on_role/);
    assert.match(sql, /security definer[\s\S]*set search_path = pg_catalog, pg_temp/i);
    assert.match(sql, /create trigger users_sync_admin_notifications[\s\S]*after insert or update of role on public\.users/i);
    assert.match(sql, /date_trunc\('second', .*created_at\)/);
  }
});
