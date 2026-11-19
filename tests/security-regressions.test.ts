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
  const triggerFiles = [
    "../script/sql/04_functions.sql",
    "../script/sql2/04_functions_triggers_grants.sql",
  ];

  for (const file of triggerFiles) {
    const sql = await source(file);
    const triggerBody = sql.match(
      /create or replace function private\.handle_new_user\(\)([\s\S]*?)\$\$;/i,
    )?.[1];

    assert.ok(triggerBody, `handle_new_user() was not found in ${file}`);
    assert.doesNotMatch(triggerBody, /raw_user_meta_data\s*->>\s*'role'/i);
    assert.match(triggerBody, /new\.email,\s*'customer'\s*\)/i);
  }
});
