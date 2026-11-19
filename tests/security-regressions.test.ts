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
