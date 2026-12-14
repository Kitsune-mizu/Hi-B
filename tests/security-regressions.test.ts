import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const source = (relativePath: string) =>
  readFile(new URL(relativePath, import.meta.url), "utf8");

test("signup cannot invoke email-based account deletion", async () => {
  const signupPage = await source("../app/auth/sign-up/page.tsx");

  assert.doesNotMatch(signupPage, /cleanupUnverifiedUser/);
  await assert.rejects(source("../app/actions/auth-cleanup.ts"), {
    code: "ENOENT",
  });
});

test("admin layout requires the database profile role", async () => {
  const adminLayout = await source("../app/admin/layout.tsx");

  assert.match(adminLayout, /getTrustedUserRole\(supabase, user\.id\)/);
  assert.doesNotMatch(adminLayout, /(?:app|user)_metadata\??\.role/);
});

test("signup trigger never promotes users from raw metadata", async () => {
  const migration = await source(
    "../supabase/migrations/20261119090300_trusted_functions_and_triggers.sql",
  );
  const signupAction = await source("../app/actions/auth-actions.ts");
  const roleGuard = migration.match(
    /create or replace function private\.guard_user_role\(\)([\s\S]*?)\$\$;/i,
  )?.[1];

  assert.ok(roleGuard, "guard_user_role() was not found");
  assert.doesNotMatch(roleGuard, /raw_user_meta_data\s*->>\s*'role'/i);
  assert.match(roleGuard, /new\.role := 'customer'/i);
  assert.match(signupAction, /role:\s*'customer'/);
});


test("canonical baseline security enforces role guard and restricts payment methods", async () => {
  const functions = await source("../script/database/hibi_database_baseline.sql");
  const rls = await source("../script/database/hibi_database_baseline.sql");
  const cron = await source("../script/database/optional/cleanup_unverified_functions.sql");

  // Role guard in script
  const roleGuard = functions.match(
    /create or replace function private\.guard_user_role\(\)([\s\S]*?)\$\$;/i,
  )?.[1];
  assert.ok(roleGuard, "guard_user_role() in script/database was not found");
  assert.doesNotMatch(roleGuard, /raw_user_meta_data\s*->>\s*'role'/i);
  assert.match(roleGuard, /new\.role := 'customer'/i);

  // Users update policy restricts role
  assert.doesNotMatch(
    rls,
    /grant update \([^)]*\brole\b[^)]*\) on public\.users to authenticated/i,
  );

  // payment_methods least privilege
  assert.doesNotMatch(
    rls,
    /grant select,\s*insert,\s*update,\s*delete on public\.payment_methods to authenticated;/i,
  );
  assert.doesNotMatch(
    rls,
    /create policy [^;]*admin_read_payment_methods/i,
  );

  // Orders customer insert restriction
  assert.doesNotMatch(
    rls,
    /grant [^;]*insert[^;]* on public\.orders to authenticated/i,
  );

  // Cron automation excludes admin accounts
  assert.match(cron, /pu\.role = 'admin'/i);
  assert.match(cron, /set search_path = pg_catalog, pg_temp/i);
});

test("public review author access cannot expose private user profiles", async () => {
  const rls = await source("../script/database/hibi_database_baseline.sql");

  // Policy lama yang membuka profil penulis review harus dihapus
  assert.match(
    rls,
    /drop policy if exists "users_public_review_names" on public\.users/i,
  );

  assert.doesNotMatch(
    rls,
    /create policy "users_public_review_names"/i,
  );

  // Anon tidak boleh membaca tabel users
  assert.match(
    rls,
    /revoke select\s*\(\s*id\s*,\s*name\s*\)\s*on public\.users\s+from public,\s*anon/i,
  );

  assert.doesNotMatch(
    rls,
    /grant select on public\.users to [^;]*\banon\b/i,
  );

  // Customer tetap bisa membaca tabel users,
  // tetapi RLS hanya mengizinkan profil sendiri atau admin
  assert.match(
    rls,
    /grant select on public\.users to authenticated,\s*service_role/i,
  );

  const ownProfilePolicy = rls.match(
    /create policy "users_read_self_or_admin"[\s\S]*?;/i,
  )?.[0];

  assert.ok(ownProfilePolicy, "User profile policy must exist");
  assert.match(ownProfilePolicy, /id\s*=\s*\(select\s+auth\.uid\(\)\)/i);
  assert.match(ownProfilePolicy, /private\.is_admin_safe\(\)/i);

  // Nama publik hanya tersedia melalui view khusus
  assert.match(
    rls,
    /grant select on public\.review_authors\s+to anon,\s*authenticated/i,
  );
});
test("client auth context does not trust user-editable role metadata", async () => {
  const authContext = await source("../contexts/auth-context.tsx");
  assert.doesNotMatch(authContext, /user_metadata\??\.role/);
  assert.match(authContext, /role: USER_ROLES\.CUSTOMER/);
});

test("logout routing resolves the admin role from the database profile", async () => {
  const logoutRoute = await source("../app/auth/logout/route.ts");
  assert.match(logoutRoute, /getTrustedUserRole\(supabase, user\.id\)/);
  assert.doesNotMatch(logoutRoute, /user_metadata\??\.role/);
});

test("admin first login creates a server-only single-device binding", async () => {
  const migration = await source(
    "../supabase/migrations/20261212113143_admin_device_binding.sql",
  );
  const enforcementMigration = await source(
    "../supabase/migrations/20261212161000_enforce_admin_device_session_rls.sql",
  );
  const modeMigration = await source(
    "../supabase/migrations/20261212170000_admin_device_link_modes.sql",
  );
  const modeHelper = await source("../lib/account/admin-account-mode.ts");
  const baseline = await source("../script/database/hibi_database_baseline.sql");
  const binding = await source("../lib/account/admin-device-binding.ts");
  const authActions = await source("../app/actions/auth-actions.ts");

  assert.match(migration, /create table if not exists public\.admin_device_links/i);
  assert.match(baseline, /create table if not exists public\.admin_device_links/i);
  assert.match(baseline, /device_link\.session_id::text[\s\S]*auth\.jwt\(\)/i);
  assert.match(migration, /enable row level security/i);
  assert.match(migration, /grant select, insert, update, delete[\s\S]*to service_role/i);
  assert.match(migration, /session_id uuid not null unique/i);
  assert.doesNotMatch(migration, /create or replace function private\.is_admin_safe/i);
  assert.doesNotMatch(enforcementMigration, /device_link_required/i);
  assert.match(modeMigration, /device_link_required boolean not null default true/i);
  assert.match(modeMigration, /device_link_required is false[\s\S]*device_link\.session_id::text/i);
  assert.match(modeMigration, /auth\.jwt\(\) ->> 'role'/i);
  assert.match(modeHelper, /device_link_required !== false/);
  assert.match(authActions, /device_link_required !== false/);
  assert.match(binding, /randomBytes\(32\)\.toString\("hex"\)/);
  assert.match(binding, /createHash\("sha256"\)/);
  assert.match(binding, /extractSessionIdFromAccessToken/);
  assert.match(binding, /data\.session_id !== sessionId/);
  assert.match(binding, /httpOnly:\s*true/);
  assert.match(binding, /secure:\s*process\.env\.NODE_ENV === "production"/);
  assert.match(authActions, /bindAdminDeviceOnLogin\(/);
  assert.match(authActions, /scope:\s*"local"/);
  assert.match(authActions, /admin_device_login_blocked/);
  assert.doesNotMatch(migration, /token\s+text\s+not null/i);
});

test("linked admin devices use a platform passkey when the fast-path cookie is missing", async () => {
  const migration = await source(
    "../supabase/migrations/20261213080610_admin_device_platform_passkeys.sql",
  );
  const secureCredentialMigration = await source(
    "../supabase/migrations/20261213081449_secure_admin_device_passkey_credential.sql",
  );
  const normalizeCredentialMigration = await source(
    "../supabase/migrations/20261213081515_normalize_device_passkey_credential_id.sql",
  );
  const reloadSchemaMigration = await source(
    "../supabase/migrations/20261213081642_reload_passkey_verifier_schema.sql",
  );
  const credentialValidationMigration = await source(
    "../supabase/migrations/20261213082053_fix_device_passkey_credential_validation.sql",
  );
  const baseline = await source("../script/database/hibi_database_baseline.sql");
  const supabaseClient = await source("../lib/supabase/client.ts");
  const binding = await source("../lib/account/admin-device-binding.ts");
  const webauthn = await source("../lib/account/admin-device-webauthn.ts");
  const login = await source("../app/panel/login/page.tsx");
  const authActions = await source("../app/actions/auth-actions.ts");
  const settingsActions = await source("../app/actions/admin-settings.ts");
  const settingsUi = await source("../components/admin/admin-linked-device-settings.tsx");

  assert.match(migration, /add column if not exists passkey_credential_id text/i);
  assert.match(migration, /add column if not exists passkey_record_id uuid/i);
  assert.match(migration, /admin_device_links_passkey_credential_id_uidx/i);
  assert.match(secureCredentialMigration, /auth\.webauthn_credentials/);
  assert.match(secureCredentialMigration, /backup_eligible is false/);
  assert.match(secureCredentialMigration, /backed_up is false/);
  assert.match(secureCredentialMigration, /to service_role/);
  assert.match(normalizeCredentialMigration, /chr\(10\)/);
  assert.match(reloadSchemaMigration, /notify pgrst, 'reload schema'/i);
  assert.match(credentialValidationMigration, /length\(p_credential_id\) between 20 and 512/);
  assert.match(credentialValidationMigration, /p_credential_id !~/);
  assert.match(baseline, /length\(p_credential_id\) between 20 and 512/);
  assert.match(baseline, /is_admin_device_bound_passkey/);
  assert.match(baseline, /backup_eligible is false/);
  assert.match(supabaseClient, /experimental:\s*\{\s*passkey:\s*true/);
  assert.match(baseline, /passkey_credential_id text/i);
  assert.match(baseline, /passkey_record_id uuid/i);
  assert.match(binding, /device_verification_required/);
  assert.match(binding, /passkey_credential_id/);
  assert.match(binding, /createAdminDevicePasskeyIntent/);
  assert.match(binding, /entry\?\.method === "passkey"/);
  assert.match(binding, /httpOnly:\s*true/);
  assert.match(webauthn, /authenticatorAttachment:\s*"platform"/);
  assert.match(webauthn, /userVerification:\s*"required"/);
  assert.match(webauthn, /backupEligible/);
  assert.match(webauthn, /flags\.backupEligible/);
  assert.match(webauthn, /allowCredentials/);
  assert.match(webauthn, /transports:\s*\["internal"\]/);
  assert.match(authActions, /admin_device_passkey_required/);
  assert.match(authActions, /createAdminDevicePasskeyIntent/);
  assert.match(login, /authenticateDeviceBoundAdminPasskey/);
  assert.match(login, /completeAdminDevicePasskeyLogin/);
  assert.match(settingsActions, /registerAdminDevicePasskey/);
  assert.match(settingsActions, /completeAdminDevicePasskeyLogin/);
  assert.match(settingsActions, /is_admin_device_bound_passkey/);
  assert.match(settingsActions, /restoreAdminDeviceBindingAfterPasskey/);
  assert.match(settingsUi, /REGISTER DEVICE PASSKEY/);
  assert.match(settingsUi, /another browser can verify this device/);
});

test("admin pages, API routes, and settings actions verify the linked device", async () => {
  const layout = await source("../app/admin/layout.tsx");
  const adminApi = await source("../lib/supabase/admin-auth.ts");
  const sessionApi = await source("../app/api/admin/sessions/route.ts");
  const monitoringApi = await source("../app/api/admin/monitoring/route.ts");
  const settingsAction = await source("../app/actions/admin-settings.ts");

  const modeHelper = await source("../lib/account/admin-account-mode.ts");
  const header = await source("../components/admin/admin-header.tsx");

  for (const content of [layout, adminApi, monitoringApi, settingsAction]) {
    assert.match(content, /verifyAdminDeviceBinding/);
  }
  assert.match(sessionApi, /getAdminDeviceLinkRequired/);
  assert.match(modeHelper, /device_link_required/);
  assert.match(adminApi, /device_not_linked/);
  assert.match(layout, /device_session_required/);
  assert.match(header, /sessionManagementEnabled/);
  assert.match(header, /if \(!user \|\| !sessionManagementEnabled\) return/);
});

test("linked admin settings hide only session management and retain account security and login history", async () => {
  const page = await source("../app/admin/settings/page.tsx");
  const linkedUi = await source("../components/admin/admin-linked-device-settings.tsx");
  const settingsUi = await source("../components/admin/admin-settings-content.tsx");
  const actions = await source("../app/actions/admin-settings.ts");
  const header = await source("../components/admin/admin-header.tsx");

  assert.match(page, /settingsResult\.data\.mode === "linked" &&/);
  assert.match(page, /AdminLinkedDeviceSettings/);
  assert.match(page, /initialData=\{settingsResult\.data\.telemetry\}/);
  assert.match(page, /showSessionManagement=\{settingsResult\.data\.mode === "sessions"\}/);
  assert.match(linkedUi, /LINKED ADMIN DEVICE/);
  assert.match(linkedUi, /UNLINK DEVICE/);
  assert.doesNotMatch(settingsUi, /LINKED ADMIN DEVICE|UNLINK DEVICE/);
  assert.match(settingsUi, /showSessionManagement &&/);
  assert.match(settingsUi, /SESSION MANAGEMENT/);
  assert.match(settingsUi, /ADMIN ACCOUNT/);
  assert.match(settingsUi, /SECURITY &amp; CLEARANCE/);
  assert.match(settingsUi, /LOGIN AUDIT HISTORY/);
  assert.match(actions, /includeSessionManagement: !session\.deviceLinkRequired/);
  assert.match(
    actions,
    /if \(includeSessionManagement\) \{[\s\S]*?rpc\(\s*"get_admin_auth_session_telemetry"/,
  );
  assert.doesNotMatch(
    actions.match(/async function buildAdminSettingsTelemetry[\s\S]*?\n\}/)?.[0] || "",
    /const sessionLogsQuery = includeSessionManagement/,
  );
  assert.match(actions, /const loginHistoryQuery = includeAdministratorDetails/);
  assert.match(actions, /includeAdministratorDetails: session\.deviceLinkRequired/);
  assert.match(actions, /ensureAdminSession\("sessions"\)/);
  assert.match(actions, /ensureAdminSession\("linked"\)/);
  assert.match(header, /sessionManagementEnabled/);
  assert.match(header, /POLL_INTERVAL_MS/);
});

test("admin device unlink requires password re-authentication before removing the binding", async () => {
  const action = await source("../app/actions/admin-settings.ts");
  const binding = await source("../lib/account/admin-device-binding.ts");
  const settingsUi = await source("../components/admin/admin-linked-device-settings.tsx");

  const unlinkAction = action.match(
    /export async function unlinkAdminDevice[\s\S]*$/,
  )?.[0];
  assert.ok(unlinkAction);
  assert.match(unlinkAction, /signInWithPassword/);
  assert.match(unlinkAction, /reauthData\.user\?\.id !== session\.user\.id/);
  assert.match(unlinkAction, /unlinkCurrentAdminDevice\(/);
  assert.match(unlinkAction, /signOut\(\{ scope: "local" \}\)/);
  assert.match(binding, /\.eq\("token_hash", tokenHash\)/);
  assert.match(settingsUi, /UNLINK DEVICE/);
  assert.match(settingsUi, /Current account password/);
  assert.match(settingsUi, /\/panel\/login\?error=device_unlinked/);
});



test("non-linked admin is restricted to the operator modules at navigation, page, and API layers", async () => {
  const sidebar = await source("../components/admin/admin-sidebar.tsx");
  const layout = await source("../app/admin/layout.tsx");
  const adminAuth = await source("../lib/supabase/admin-auth.ts");
  const accountMode = await source("../lib/account/admin-account-mode.ts");
  const customersPage = await source("../app/admin/customers/page.tsx");
  const customerDetail = await source("../app/admin/customers/[id]/page.tsx");
  const analyticsPage = await source("../app/admin/analytics/page.tsx");
  const monitoringPage = await source("../app/admin/monitoring/page.tsx");
  const customersApi = await source("../app/api/admin/customers/route.ts");
  const deletionHistoryApi = await source(
    "../app/api/admin/customers/deletion-history/route.ts",
  );
  const analyticsApi = await source("../app/api/admin/analytics/route.ts");
  const monitoringApi = await source("../app/api/admin/monitoring/route.ts");
  const orderDeleteApi = await source("../app/api/admin/orders/[id]/route.ts");

  assert.match(sidebar, /visibleNavItems/);
  assert.match(sidebar, /deviceLinkRequired\s*\?\s*navItems/);
  assert.match(sidebar, /"\/admin\/dashboard"/);
  assert.match(sidebar, /"\/admin\/products"/);
  assert.match(sidebar, /"\/admin\/orders"/);
  assert.match(sidebar, /"\/admin\/notifications"/);
  assert.match(sidebar, /"\/admin\/settings"/);
  assert.match(layout, /AdminSidebar deviceLinkRequired=\{deviceLinkRequired\}/);
  const header = await source("../components/admin/admin-header.tsx");
  assert.match(header, /sessionManagementEnabled \? "OPERATOR AREA" : "ADMIN AREA"/);
  assert.match(sidebar, /deviceLinkRequired \? "ADMIN" : "OPERATOR"/);

  assert.match(adminAuth, /OPERATOR_ALLOWED_MODULES/);
  assert.match(adminAuth, /"dashboard",[\s\S]*"products",[\s\S]*"orders",[\s\S]*"settings"/);
  assert.match(adminAuth, /requireAdminApiSession\(module: AdminApiModule\)/);
  assert.match(accountMode, /requireLinkedAdminPageAccess/);
  for (const page of [customersPage, customerDetail, analyticsPage, monitoringPage]) {
    assert.match(page, /requireLinkedAdminPageAccess/);
  }
  assert.match(customersApi, /requireAdminApiSession\("customers"\)/);
  assert.match(deletionHistoryApi, /requireAdminApiSession\("customers"\)/);
  assert.match(analyticsApi, /requireAdminApiSession\("analytics"\)/);
  assert.match(monitoringApi, /only to linked administrators/i);
  assert.match(orderDeleteApi, /requireAdminApiSession\("order-delete"\)/);
});

test("customer deletion history API is linked-admin-only and server-side", async () => {
  const route = await source(
    "../app/api/admin/customers/deletion-history/route.ts",
  );
  const management = await source(
    "../components/admin/customers-management.tsx",
  );
  const historyUi = await source(
    "../components/admin/customer-deletion-history.tsx",
  );

  assert.match(route, /requireAdminApiSession\("customers"\)/);
  assert.match(route, /createAdminClient\(\)/);
  assert.match(route, /Cache-Control["']?\s*:\s*["']no-store/);
  assert.match(route, /MAX_HISTORY_LIMIT = 50/);
  assert.match(route, /\.range\(offset, offset \+ limit - 1\)/);
  assert.match(route, /\.ilike\(\s*"normalized_email"/);
  assert.doesNotMatch(route, /service_role|SUPABASE_SERVICE_ROLE_KEY/);
  assert.match(management, /CustomerDeletionHistory/);
  assert.match(historyUi, /\/api\/admin\/customers\/deletion-history/);
  assert.match(historyUi, /Email[\s\S]*Account ID[\s\S]*Requested At[\s\S]*Deleted At[\s\S]*Status[\s\S]*Source/);
  assert.doesNotMatch(historyUi, /\.from\(["']customer_account_deletion_audit["']\)/);
});

test("operator settings contain only own session management while linked admin retains account history", async () => {
  const settingsPage = await source("../app/admin/settings/page.tsx");
  const settingsUi = await source("../components/admin/admin-settings-content.tsx");
  const actions = await source("../app/actions/admin-settings.ts");
  const sessionsApi = await source("../app/api/admin/sessions/route.ts");

  assert.match(settingsPage, /showAdministratorDetails=\{settingsResult\.data\.mode === "linked"\}/);
  assert.match(settingsPage, /scopeSelfOnly=\{settingsResult\.data\.mode === "sessions"\}/);
  assert.match(settingsUi, /showAdministratorDetails &&/);
  assert.match(settingsUi, /scopeSelfOnly/);
  assert.match(settingsUi, /YOUR ACCOUNT/);
  assert.match(actions, /includeAdministratorDetails: session\.deviceLinkRequired/);
  assert.match(actions, /: \[session\.user\.id\]/);
  assert.match(actions, /Operators can only revoke sessions from their own account/);
  assert.match(sessionsApi, /if \(!auth\.deviceLinkRequired\) \{[\s\S]*adminUsersQuery\.eq\("id", auth\.user\.id\)/);
  assert.match(sessionsApi, /Operators can only revoke their own sessions/);
});

test("linked admin sign out preserves its device binding and is separate from unlink", async () => {
  const actions = await source("../app/actions/admin-settings.ts");
  const linkedUi = await source("../components/admin/admin-linked-device-settings.tsx");

  const signOutAction = actions.match(
    /export async function signOutLinkedAdminSession[\s\S]*?(?=export async function unlinkAdminDevice)/,
  )?.[0];
  assert.ok(signOutAction);
  assert.match(signOutAction, /ensureAdminSession\("linked"\)/);
  assert.match(signOutAction, /auth\.signOut\(\{ scope: "local" \}\)/);
  assert.match(signOutAction, /Intentionally preserve admin_device_links and the HttpOnly device cookie/);
  assert.doesNotMatch(signOutAction, /unlinkCurrentAdminDevice|clearAdminDeviceCookie/);
  assert.match(linkedUi, /SIGN OUT/);
  assert.match(linkedUi, /Sign Out closes this login session only/);
  assert.match(linkedUi, /UNLINK DEVICE/);
});

test("operator RLS is module-scoped and preserves linked-only user and audit access", async () => {
  const migration = await source("../supabase/migrations/20261213011500_admin_operator_module_access.sql");
  const baseline = await source("../script/database/hibi_database_baseline.sql");

  assert.match(migration, /create or replace function private\.is_admin_safe/);
  assert.match(migration, /u\.device_link_required is true[\s\S]*device_link\.session_id::text/);
  assert.match(migration, /create or replace function private\.is_admin_or_operator_safe/);
  assert.match(migration, /products_admin_(?:insert|update|delete)/);
  assert.match(migration, /orders_admin_update[\s\S]*private\.is_admin_or_operator_safe/);
  assert.match(migration, /orders_admin_delete_terminal[\s\S]*private\.is_admin_safe/);
  assert.match(migration, /auth_logs_admin_read[\s\S]*private\.is_admin_safe/);
  assert.match(migration, /users_admin_delete[\s\S]*private\.is_admin_safe/);
  assert.match(migration, /admin_adjust_product_stock_impl[\s\S]*private\.is_admin_or_operator_safe/);
  assert.match(baseline, /create or replace function private\.is_admin_or_operator_safe/);
  assert.match(baseline, /products_admin_insert[\s\S]*private\.is_admin_or_operator_safe/);
});


test("operators share operational admin notifications while customer status notifications use the server-only helper", async () => {
  const notificationHelper = await source("../lib/helpers/notification-helpers.ts");
  const orderStatusApi = await source("../app/api/admin/orders/[id]/status/route.ts");
  const moduleAccessMigration = await source("../supabase/migrations/20261213011500_admin_operator_module_access.sql");
  const notificationMigration = await source("../supabase/migrations/20261213064928_admin_operator_notifications_parity.sql");
  const baseline = await source("../script/database/hibi_database_baseline.sql");

  assert.match(notificationHelper, /createAdminClient\(\)/);
  assert.match(notificationHelper, /export async function createOrderStatusUpdatedNotification/);
  assert.match(orderStatusApi, /createOrderStatusUpdatedNotification/);
  assert.doesNotMatch(orderStatusApi, /\.from\("notifications"\)/);
  assert.match(moduleAccessMigration, /Notification INSERT remains linked-admin-only/);

  for (const policy of [
    "notifications_owner_read",
    "notifications_owner_or_admin_insert",
    "notifications_owner_or_admin_update",
    "notifications_owner_or_admin_delete",
  ]) {
    const policyBlock = notificationMigration.slice(
      notificationMigration.indexOf(`create policy "${policy}"`),
    );
    assert.ok(policyBlock.length > 0, `${policy} is recreated by notification parity migration`);
    assert.match(policyBlock.slice(0, 450), /private\.is_admin_or_operator_safe\(\)/);
  }

  assert.match(notificationMigration, /link, ''\) like '\/admin\/%'/);
  assert.match(notificationMigration, /new_order.*low_stock.*product_update.*order_cancelled/);
  assert.match(notificationMigration, /date_trunc\('second', .*created_at\)/);
  assert.match(notificationMigration, /read_status,[\s\S]*false/);
  assert.match(notificationMigration, /create or replace function private\.sync_admin_notifications_on_role/);
  assert.match(notificationMigration, /security definer[\s\S]*set search_path = pg_catalog, pg_temp/i);
  assert.match(notificationMigration, /after insert or update of role on public\.users/i);
  assert.match(baseline, /create policy "notifications_owner_or_admin_insert"[\s\S]*private\.is_admin_or_operator_safe\(\)/);
  assert.match(baseline, /create or replace function private\.sync_admin_notifications_on_role/);
  assert.match(baseline, /create trigger users_sync_admin_notifications/i);
});

test("operators cannot purge archived orders in the UI or through the delete API", async () => {
  const ordersPage = await source("../app/admin/orders/page.tsx");
  const ordersTable = await source("../components/admin/realtime-orders-table.tsx");
  const deleteApi = await source("../app/api/admin/orders/[id]/route.ts");

  assert.match(ordersPage, /getAdminDeviceLinkRequired/);
  assert.match(ordersPage, /canDeleteArchivedOrders=\{canDeleteArchivedOrders\}/);
  assert.match(ordersTable, /filterView === "archive" && canDeleteArchivedOrders/);
  assert.match(ordersTable, /enableRowSelection: filterView === "archive" && canDeleteArchivedOrders/);
  assert.match(ordersTable, /filterView === "archive" && canDeleteArchivedOrders && selectedIds.length > 0/);
  assert.match(deleteApi, /requireAdminApiSession\("order-delete"\)/);
});

test("account mode lookup failures fail closed for privileged admin pages and APIs", async () => {
  const layout = await source("../app/admin/layout.tsx");
  const adminApi = await source("../lib/supabase/admin-auth.ts");
  const pageGuard = await source("../lib/account/admin-account-mode.ts");
  const settingsAction = await source("../app/actions/admin-settings.ts");
  const monitoringApi = await source("../app/api/admin/monitoring/route.ts");

  assert.match(layout, /Account mode lookup failed/);
  assert.match(layout, /account_mode_unavailable/);
  assert.match(adminApi, /Account mode verification unavailable|reason: "service_unavailable"/);
  assert.match(pageGuard, /catch\(\(\) => null\)/);
  assert.match(settingsAction, /Unable to verify administrator account mode/);
  assert.match(monitoringApi, /Account mode verification unavailable/);
});


test("single admin session revoke deletes the Auth session and forces the target browser to sign out", async () => {
  const migration = await source(
    "../supabase/migrations/20261213115810_revoke_individual_admin_sessions.sql",
  );
  const hardeningMigration = await source(
    "../supabase/migrations/20261213120401_harden_admin_session_revocation_checks.sql",
  );
  const indexMigration = await source(
    "../supabase/migrations/20261213120639_index_admin_session_revocations_revoked_by.sql",
  );
  const baseline = await source("../script/database/hibi_database_baseline.sql");
  const middleware = await source("../lib/supabase/middleware.ts");
  const sessionsApi = await source("../app/api/admin/sessions/route.ts");
  const statusApi = await source("../app/api/admin/session-status/route.ts");
  const revocationGuard = await source(
    "../components/admin/admin-session-revocation-guard.tsx",
  );
  const adminLayout = await source("../app/admin/layout.tsx");
  const settingsAction = await source("../app/actions/admin-settings.ts");
  const settingsUi = await source(
    "../components/admin/admin-settings-content.tsx",
  );

  for (const sql of [migration, hardeningMigration, baseline]) {
    assert.match(sql, /delete from auth\.sessions/i);
    assert.match(sql, /is_current_admin_auth_session_active/i);
    assert.match(sql, /revoke_admin_auth_session/i);
    assert.match(sql, /from public, anon, authenticated/i);
  }

  assert.match(hardeningMigration, /create table if not exists public\.admin_session_revocations/i);
  assert.match(hardeningMigration, /enable row level security/i);
  assert.match(hardeningMigration, /admin_session_revocations_read_own/i);
  assert.match(hardeningMigration, /using \(\(select auth\.uid\(\)\) = user_id\)/i);
  assert.match(
    hardeningMigration,
    /function public\.is_current_admin_auth_session_active\(\)[\s\S]*?security invoker/i,
  );
  assert.match(hardeningMigration, /grant execute on function public\.is_current_admin_auth_session_active\(\)[\s\S]*?to authenticated, service_role/i);
  assert.match(
    baseline,
    /function public\.is_current_admin_auth_session_active\(\)[\s\S]*?security invoker/i,
  );
  assert.match(indexMigration, /admin_session_revocations_revoked_by_idx/i);
  assert.match(baseline, /admin_session_revocations_revoked_by_idx/i);

  assert.match(middleware, /isAdminApiPath/);
  assert.match(middleware, /rpc\("is_current_admin_auth_session_active"\)/);
  assert.match(middleware, /SESSION_REVOKED/);
  assert.match(sessionsApi, /rpc\(\s*"revoke_admin_auth_session"/);
  assert.match(sessionsApi, /targetSessionId === currentSessionId/);
  assert.match(settingsAction, /rpc\(\s*"revoke_admin_auth_session"/);
  assert.match(statusApi, /NextResponse\.json/);
  assert.match(revocationGuard, /api\/admin\/session-status/);
  assert.match(revocationGuard, /signOut\(\{ scope: "local" \}\)/);
  assert.match(revocationGuard, /setInterval/);
  assert.match(adminLayout, /AdminSessionRevocationGuard/);
  assert.match(settingsUi, /revokeSingleAdminSession/);
});


test("operator session slots use canonical Auth session creation timestamps across browsers", async () => {
  const migration = await source(
    "../supabase/migrations/20261213122431_use_auth_session_creation_time_for_admin_slots.sql",
  );
  const baseline = await source("../script/database/hibi_database_baseline.sql");
  const settingsAction = await source("../app/actions/admin-settings.ts");
  const sessionsApi = await source("../app/api/admin/sessions/route.ts");

  for (const sql of [migration, baseline]) {
    assert.match(sql, /from auth\.sessions as auth_session/i);
    assert.match(sql, /auth_session\.created_at/i);
    assert.match(sql, /get_admin_auth_session_telemetry/i);
    assert.match(sql, /from public, anon, authenticated/i);
    assert.match(sql, /to service_role/i);
  }

  assert.match(settingsAction, /rpc\(\s*"get_admin_auth_session_telemetry"/);
  assert.match(sessionsApi, /rpc\(\s*"get_admin_auth_session_telemetry"/);
  assert.match(settingsAction, /signedInAt: row\.created_at/);
  assert.match(sessionsApi, /signedInAt: row\.created_at/);
  assert.doesNotMatch(
    settingsAction.match(/for \(const row of authSessionRows\)[\s\S]*?\n  \}/)?.[0] || "",
    /last_sign_in_at/,
  );
  assert.match(
    settingsAction,
    /chronologicallySorted = Array\.from\(rawSessionsMap\.values\(\)\)\.sort/,
  );
  assert.match(
    sessionsApi,
    /const sortedSessions = sessionsWithoutSlots\.sort/,
  );
});


test("admin session labels include browser names from the server User-Agent", async () => {
  const migration = await source(
    "../supabase/migrations/20261213123724_enrich_admin_session_browser_user_agents.sql",
  );
  const baseline = await source("../script/database/hibi_database_baseline.sql");
  const settingsAction = await source("../app/actions/admin-settings.ts");
  const sessionsApi = await source("../app/api/admin/sessions/route.ts");
  const deviceParser = await source("../lib/account/session-device.ts");

  for (const sql of [migration, baseline]) {
    assert.match(sql, /left join lateral/i);
    assert.match(sql, /auth_log\.activity_type = 'session_heartbeat'/i);
    assert.match(sql, /metadata ->> 'userAgent'/i);
    assert.match(sql, /auth_session\.user_agent/i);
  }

  assert.match(
    settingsAction,
    /const userAgent = isCurrent\s*\? currentUserAgent/,
  );
  assert.match(
    sessionsApi,
    /const userAgent = isCurrent\s*\? enrichUserAgentWithClientHints/,
  );
  assert.match(settingsAction, /deviceLabel: parsed\.label/);
  assert.match(sessionsApi, /deviceLabel: parsed\.label/);
  assert.match(deviceParser, /browserName = "Edge"/);
  assert.match(deviceParser, /browserName = "Chrome"/);
  assert.match(deviceParser, /browserName = "Firefox"/);
  assert.match(deviceParser, /label: browserName \?/);
  assert.match(sessionsApi, /const userAgent = enrichUserAgentWithClientHints/);
  assert.match(sessionsApi, /hasBrowserUserAgent/);
  assert.match(sessionsApi, /browser: parsed\.browser,[\s\S]*?userAgent,/);
});


test("linked admin browsers automatically sign out when the device binding moves", async () => {
  const adminLayout = await source("../app/admin/layout.tsx");
  const sessionStatus = await source("../app/api/admin/session-status/route.ts");
  const sessionGuard = await source(
    "../components/admin/admin-session-revocation-guard.tsx",
  );
  const binding = await source("../lib/account/admin-device-binding.ts");
  const loginAction = await source("../app/actions/admin-settings.ts");

  assert.match(adminLayout, /mode=\{deviceLinkRequired \? "linked-device" : "auth-session"\}/);
  assert.match(adminLayout, /<AdminSessionRevocationGuard/);
  assert.match(sessionStatus, /verifyAdminDeviceBinding\(/);
  assert.match(sessionStatus, /getAdminDeviceLinkRequired\(/);
  assert.match(sessionStatus, /DEVICE_BINDING_REPLACED/);
  assert.match(binding, /data\.session_id !== sessionId/);
  assert.match(binding, /safeHashEquals\(data\.token_hash, tokenHash\)/);
  assert.match(
    loginAction,
    /restoreAdminDeviceBindingAfterPasskey\([\s\S]*?credentialId/,
  );
  assert.match(sessionGuard, /SESSION_CHECK_INTERVAL_MS = 4_000/);
  assert.match(sessionGuard, /mode === "linked-device"/);
  assert.match(sessionGuard, /signOut\(\{ scope: "local" \}\)/);
  assert.match(sessionGuard, /device_session_required/);
  assert.match(sessionGuard, /document\.visibilityState === "visible"/);
});
