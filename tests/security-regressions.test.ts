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

  assert.match(
    adminLayout,
    /\.from\("users"\)\s*\.select\("role"\)\s*\.eq\("id", user\.id\)\s*\.maybeSingle\(\)/,
  );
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
  const functions = await source("../script/database/02_functions_triggers.sql");
  const rls = await source("../script/database/03_rls_grants.sql");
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
  const rls = await source("../script/database/03_rls_grants.sql");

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
  assert.match(logoutRoute, /\.from\("users"\)[\s\S]*?\.select\("role"\)/);
  assert.doesNotMatch(logoutRoute, /user_metadata\??\.role/);
});
