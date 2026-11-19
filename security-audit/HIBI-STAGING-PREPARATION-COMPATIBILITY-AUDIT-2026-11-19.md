# Hikari Bouken — Staging Preparation & Final Compatibility Audit

**Status: NOT READY TO RUN — staging state, lineage, and runner are Needs Validation.**

This is a repository-only, read-only audit. No staging/production connection was made,
no credential values were read or printed, no migration/build was run, and no source or
SQL was changed. The only new file for this task is this report.

## 1. Database lineage and active staging state

| Question | Repository evidence | Staging result |
|---|---|---|
| Intended line for migration 16 | `script/sql/README.md` and the migration header limit it to `script/sql/`. | **Needs Validation** — no staging connection or project metadata is available in the repository. |
| `script/sql/` history | Setup scripts 01–08, forward files 09–15, then the unexecuted candidate 16. Core tables are in 02; discount fields are added by 11; order notes by 15. | **Needs Validation** — files are not proof those scripts were applied, in what order, or without local edits. |
| `script/sql2/` history | A distinct 01–07 path. Its core schema folds changes such as structured addresses, `discount_price`, and `orders.notes` into 02; 07 combines admin setup with test-account seeding. | **Needs Validation** — do not combine this path with `script/sql/` or infer it is staging's path. |
| Migration runner/history | No `supabase/config.toml`, `supabase/migrations/`, migration-runner package/script, or repository migration ledger was found. The README documents Supabase SQL Editor use for admin provisioning, not a transaction contract for migration 16. | **Needs Validation** — identify the actual runner and deployed migration ledger before planning execution. |
| Active schema, functions, triggers, grants, policies, and rows | The SQL files describe possible repository states only. | **Needs Validation** — no live catalog, role, order, stock, cart, or admin inventory was queried. |

The source-defined objects most relevant to this migration are:

- Schemas/extensions: `public`, `private`, `private_admin`, `auth`, and the declared
  `uuid-ossp`, `pgcrypto`, and `pg_cron` extensions. In both SQL baselines,
  `private`/`private_admin` schema access is revoked from `PUBLIC`, `anon`, and
  `authenticated`, then granted to `service_role`.
- Tables: `public.users`, `products`, `orders`, `order_items`, `cart`, and the
  `notification_settings`/`notifications` tables used by signup and order flows.
- Auth/signup source: `private.handle_new_user()` and the `on_auth_user_created`
  trigger on `auth.users`; validation and `updated_at` trigger functions are also
  declared by 04.
- Trusted role provisioning source: `private.provision_user()` in
  `script/sql/08_admin_setup.sql` and `script/sql2/07_admin_setup.sql`; it is
  `SECURITY DEFINER`, grants execute to `service_role`, and revokes from `anon` and
  `authenticated`. The private-schema ACL in baseline 01 is also part of the access
  boundary. The active schema/function ACLs still need verification.
- Checkout candidate: migration 16 defines the seven-argument
  `public.create_order_from_cart`, `public.request_order_cancellation`, private cart
  serialization and stock-restoration trigger functions, new order markers/indexes,
  and replacement orders/order-items policies. These objects are not evidence of
  applied database state.

Repository policy names for orders/order items include:

- Orders: `orders_own`, `orders_admin`, `service_role_orders`,
  `users_read_own_orders`, `users_create_own_orders`, `users_update_own_orders`,
  `admin_read_all_orders`, `admin_update_orders`, `service_role_orders_all`,
  `orders_user_access`, and `orders_admin_access`; `script/sql2/` additionally
  contains `admin_all_orders`.
- Order items: `order_items_own`, `order_items_admin`,
  `service_role_order_items`, `users_read_own_order_items`,
  `users_create_own_order_items`, `admin_read_all_order_items`,
  `service_role_order_items_all`, `order_items_user_access`, and
  `order_items_admin_access`.
- Migration 16 adds/replaces its own read/admin/restrictive policy names and aborts
  for unrecognized order/order-item policy names. Matching a known name alone does
  not prove the active policy expression is the repository version; capture and
  review actual `pg_policies` output.

For the authorized staging operator, use read-only catalog inspection and retain the
output only in the approved staging evidence store. Do not query or export credentials
or unrelated customer data. At minimum inventory:

```sql
select extname, extversion
from pg_catalog.pg_extension
where extname in ('uuid-ossp', 'pgcrypto', 'pg_cron');

select n.nspname, p.oid::regprocedure as signature, r.rolname as owner,
       p.prosecdef, p.proconfig, p.proacl
from pg_catalog.pg_proc p
join pg_catalog.pg_namespace n on n.oid = p.pronamespace
join pg_catalog.pg_roles r on r.oid = p.proowner
where (n.nspname = 'public' and p.proname in
       ('create_order_from_cart', 'request_order_cancellation'))
   or (n.nspname = 'private' and p.proname in
       ('handle_new_user', 'is_admin_safe', 'validate_price',
        'validate_stock', 'provision_user'));

select t.tgrelid::regclass as relation, t.tgname,
       p.oid::regprocedure as trigger_function,
       r.rolname as function_owner, p.prosecdef, p.proconfig
from pg_catalog.pg_trigger t
join pg_catalog.pg_proc p on p.oid = t.tgfoid
join pg_catalog.pg_roles r on r.oid = p.proowner
where not t.tgisinternal
  and (t.tgrelid in ('auth.users'::regclass, 'public.cart'::regclass,
                     'public.orders'::regclass));

select schemaname, tablename, policyname, roles, cmd, qual, with_check
from pg_catalog.pg_policies
where schemaname = 'public'
  and tablename in ('orders', 'order_items', 'users', 'cart');
```

Also record schema/table/routine ACLs, the migration platform's history, and the
existence/owner/ACL of both checkout signatures. Catalog dependencies cannot reveal
external/PostgREST clients; those require a separate caller inventory. Avoid exporting
`auth.users` contents or function bodies that may contain environment-specific data.

## 2. Migration 16 compatibility and recovery

### Prerequisites visible in source

Migration 16 checks for the core relations, `auth.uid()`, `private.is_admin_safe()`,
`private.validate_price(numeric)`, `private.validate_stock(integer)`, and most columns
used by the checkout. The `script/sql/` lineage adds `products.discount_price` in 11
(11.2 repeats that idempotently) and `orders.notes` in 15. The corresponding SQL2
schema has some of these fields already folded into 02. Shipping fields originate in
core 02 and are further constrained/backfilled by 09.

This static preflight is helpful but does **not** prove:

- the target's full schema equals either repository baseline;
- all effective table/schema privileges are sufficient for DDL and definer functions;
- every existing relevant function has the expected `prosecdef`, safe `search_path`,
  ACL, and usable owner/table privileges;
- triggers or policies have not been customized under known names;
- migration execution is one transaction in the actual runner.

The candidate sets new functions to `SECURITY DEFINER` with
`search_path = pg_catalog, pg_temp`, qualifies application schemas, and restricts RPC
execution to `authenticated`. Existing baseline helpers (`is_admin`, `is_admin_safe`,
validators, signup, and provisioning) use `search_path = public`; their source bodies
qualify application tables, but the live definitions, owners, ACLs, and effective
privileges still require inspection. Do not change any function owner speculatively.

### Legacy six-argument checkout RPC

The candidate preflight explicitly aborts if
`public.create_order_from_cart(text,text,text,text,text,text)` exists. The current
repository application caller sends the new seven-argument RPC; no other current
application/SQL caller of the six-argument signature was found. However, the actual
staging function, `EXECUTE` grants, older deployed application versions, and external
clients are unknown. Inspect its owner, `SECURITY DEFINER` flag, `search_path`, ACL,
and database dependencies before retiring it. The preflight does not drop it or discover
HTTP clients.

Because the migration refuses that overload and the new application requires the
seven-argument RPC, do not leave old application instances serving checkout during the
switch. Plan a controlled checkout maintenance/feature-gate window, or approve and test
a reviewed compatibility design before rollout.

### Transaction and rollback

Migration 16 has explicit `BEGIN`/`COMMIT`, and its DDL is transaction-capable in
PostgreSQL. The repository does not establish how the actual SQL Editor/runner submits
the file, handles statement errors, or commits. **Needs Validation:** on a disposable
database, run the whole file through the exact staging runner, force a deliberate
failure after DDL has started, and verify that no column, index, function, trigger,
grant, or policy remains partially applied; then verify a clean retry.

- Before commit: verify the runner rolled back the full transaction before retrying.
- After commit: stop rollout; prefer a reviewed forward correction or restore a
  pre-migration snapshot. A snapshot restore may discard writes made after the snapshot.
  Do not improvise a destructive down migration for checkout/idempotency/restock data.
- Verify the legacy overload is absent and new RPC/grants/policies/triggers match the
  approved catalog snapshot before deploying app code.

## 3. Separate signup role-security migration

Current repository SQL source in both 04 files now hard-codes
`public.users.role = 'customer'` for a new auth user and does not update `role` in the
`ON CONFLICT` clause. The signup action submits `user_metadata: { name }` and inserts a
customer profile; the current admin layout checks `public.users.role`, not role metadata.
These are source facts only—the user notes that this hardening has not reached the
active database, so its live trigger remains **Needs Validation**.

Prepare a separate, forward-only, lineage-specific role migration (migration number
assigned only after the actual ledger is known). It should:

1. Inspect and update only `private.handle_new_user()` and verify the existing
   `on_auth_user_created` trigger is bound to the intended function. Do not replay all
   of 04 or replace unrelated triggers/functions.
2. Always insert new profiles with the literal customer role; never source the role
   from `raw_user_meta_data`. On conflict update profile name/email only—never role.
3. Use a hardened search path and qualified objects, retain the established owner
   rather than changing it, and explicitly limit function/schema access to the trusted
   auth-trigger/provisioning path. The current SQL baseline revokes private schema
   usage from `PUBLIC`, `anon`, and `authenticated`; verify active ACLs. The
   `provision_user` source explicitly revokes from anon/authenticated but relies on
   that schema ACL for `PUBLIC`, so explicit function ACL review is warranted.
4. Make no `UPDATE users SET role = ...` migration-wide. Preserve every existing admin
   row and keep admin promotion in the trusted service-role provisioning workflow.

Do not run the full SQL2 `07_admin_setup.sql` seed section against a shared or existing
staging dataset; it deliberately changes designated test-account roles. Use isolated
test accounts and verify the trusted provisioning function's owner, schema usage, and
execute grants.

## 4. Staging test plan

Use an isolated, restorable database whose lineage is first proven. Do not use
production data or credentials in test output.

1. **Lineage/catalog:** determine SQL path and migration ledger; inventory schemas,
   table columns/constraints/indexes, relevant function signatures/owners/definer flags/
   search paths/ACLs, triggers, grants, and all order/user/cart policies.
2. **Migration 16:** test clean install and representative upgrade; verify existing
   orders, items, users/admin roles, cart, and stock are unchanged by application.
   Force failure mid-script and confirm all-or-nothing rollback/retry.
3. **Legacy RPC:** test present/absent six-argument overload preflight, its recorded
   grants/dependencies, and rejection of calls by anon/customer/admin/service-role as
   appropriate. Verify only the intended authenticated seven-argument RPC executes.
4. **Concurrent checkout/cart:** run two checkouts against the same cart; race checkout
   with cart insert, quantity update, remove, and clear. Check no row outside the
   captured order is silently deleted and no false-success update occurs.
5. **Idempotency/retry:** lose the client response after commit, repeat the same key,
   verify one order and one stock deduction; test a new cart snapshot/new key.
6. **Inventory/cancel:** verify deduction and exact restoration on
   `canceled_request` → `cancelled`; repeat approval (no second restock), reject a
   request (no restock), and approve an unmarked legacy order (no inferred restock).
7. **RLS/grants:** as anon, customer A, customer B, admin, and service role, test
   cross-customer reads, direct writes, RPC execute, admin status updates/deletes, and
   the order-item operations the dashboard actually uses. Source currently grants
   authenticated `SELECT, INSERT` on `order_items`, not `UPDATE, DELETE`; validate
   whether any supported admin workflow needs those operations.
8. **Invoice:** compare new invoice breakdown to stored order columns and legacy invoice
   grand total to `orders.total_price`; verify escaping and browser print/open behavior.
9. **Signup/admin:** attempt Auth signup with `user_metadata.role = admin`; the profile
   must remain customer. Verify ordinary customers cannot enter admin layout/API,
   legitimate existing admins remain admins, and only the service-role provisioning
   path can provision a new test admin.
10. **Failure injection:** fail the signup profile insert and notification delivery in
    isolated tests; verify existing documented error behavior and no role changes.
11. **Application checks:** after generated-file remediation, run focused regression
    tests, `npx tsc --noEmit`, `npm run lint`, and `npm run build` in the project CI
    Node environment; retain build/lint logs without secrets.

## 5. Next.js generated types, ESLint, and build validation

- `package.json` requests `next: ^16.2.6`; `package-lock.json` and local `npm ls` resolve
  **Next 16.2.6**. The lock metadata requires Node `>=20.9.0`; this workspace is Node
  24.20.0/npm 11.19.0, but CI's runtime is **Needs Validation**.
- `next-env.d.ts` is tracked and contains committed merge markers around imports of
  `./.next/dev/types/routes.d.ts` and `./.next/types/routes.d.ts` (lines 3, 5, 7).
  Both generated route files currently exist. This matches Next 16's separate
  development output (`.next/dev`) and production output (`.next`); it is not evidence
  that one route type path should be manually selected.
- `.gitignore` already lists `next-env.d.ts`, but the file is tracked, so the ignore
  rule does not remove it from version control. Next.js TypeScript documentation says
  this file is generated, should not be edited, and should be ignored/untracked.
  Recommended resolution after approval: remove it from Git tracking while retaining
  the ignore rule, then regenerate using the installed Next version (`npm exec -- next
  typegen`, or a sequential `npm run build`). Do not hand-merge the two imports and do
  not run dev/typegen/build concurrently while validating the generated root file.
  Follow with `npx tsc --noEmit` and production build. Official references:
  [Next.js TypeScript / `next-env.d.ts`](https://nextjs.org/docs/app/api-reference/config/typescript)
  and [Next CLI / typegen and separate dev output](https://nextjs.org/docs/app/api-reference/cli/next).
- Prior typecheck evidence is blocked by TS1185 at those merge-marker lines. A
  production build has not been verified and should not be claimed successful until
  `next-env.d.ts` is regenerated and CI build passes.
- `npm run lint` invokes `eslint .`, which is the right CLI shape for Next 16 (the
  `next lint` command was removed). But this repository has no declared `eslint` or
  `eslint-config-next` dependency and no `eslint.config.*`/`.eslintrc.*` file.
  `npm ls next eslint --depth=0` finds Next but no local ESLint. The earlier `npm exec`
  trial fetched ESLint 10.15.0 and stopped because no `eslint.config.*` exists; this is
  not evidence of a source lint failure.
- Do not add dependencies in this audit. If approved, use a flat
  `eslint.config.mjs` with `eslint-config-next@16.2.6` and an ESLint version satisfying
  its `>=9` peer requirement. Next's current ESLint documentation supports ESLint 9/10;
  prefer ESLint 9 until CI runtime/plugin peer compatibility is confirmed. ESLint 10
  requires Node `^20.19.0`, `^22.13.0`, or `>=24`. Reference:
  [Next.js ESLint configuration](https://nextjs.org/docs/app/api-reference/config/eslint).

## 6. Reliability: notification loss and outbox recommendation

The checkout RPC commits order/items/stock/cart before `createOrderAction` loads the
profile and sends admin/customer notifications. Admin in-app notifications are
best-effort after commit; the action does not retry them on an idempotency replay.
If the process stops after commit or notification insertion fails, an order can exist
without its notification. The current email helper is a stub: provider send code is
commented out and it returns a success-shaped placeholder; actual email delivery is
not verified or implemented in this source.

Recommendation (not implemented): add a separate transactional outbox only after
approving delivery semantics and worker hosting. Insert one uniquely keyed
`order_placed` event inside the same transaction as the order. A trusted worker should
claim events atomically (`FOR UPDATE SKIP LOCKED`/lease), retry with bounded backoff,
and record attempts, completion, and non-sensitive failure codes. Store minimal
references rather than unnecessary PII; deny client access to the outbox. Preserve
current message/email content and recipient rules.

An outbox guarantees durable enqueue with the order, not exactly-once external delivery.
Use provider idempotency keys or consumer-side event/recipient dedupe to reduce
duplicates; otherwise delivery is at-least-once. Test worker crash after delivery but
before acknowledgment, transient provider/database errors, duplicate workers, poison
events, and manual replay. The project currently has `pg_cron` cleanup automation but
no order-notification outbox/worker; scheduling/worker infrastructure is **Needs
Validation**.

## 7. Additional migrations and deployment order

### Migration list

1. **Required: separate signup-role hardening migration**, specific to the verified
   SQL lineage. It updates only the auth signup handler/privileges, forces new roles
   to customer, preserves existing roles on conflict, and keeps admin provisioning
   trusted. Assign its migration number only after inspecting the staging ledger.
2. **Conditional: transactional notification outbox migration**, only if durable
   delivery is approved. It needs an outbox schema/index/ACL plus an atomic enqueue in
   checkout and an independently deployed worker; do not treat a table-only migration
   as completion.
3. **Migration 16 checkout/RLS candidate** remains the already-prepared
   `script/sql/16_atomic_order_checkout.sql`; it is not applied and is not certified
   for SQL2 or any active database.

### Deployment sequence

1. Clone/restore staging and establish the actual SQL lineage, database history,
   function/policy/grant catalog, six-argument RPC status, existing admin inventory,
   and runner. Stop if these cannot be proven.
2. Apply and verify the separate signup-role migration first in staging; confirm
   existing admin `id/role` pairs are unchanged and metadata signup remains customer.
3. Run migration 16 in a controlled checkout maintenance/feature-gate window using the
   verified whole-file transactional runner. Capture before/after schema-policy-grant
   diffs and run rollback fault injection.
4. Only after migration verification, deploy the application version calling the
   seven-argument RPC and smoke-test customer/admin flows. Re-enable checkout after
   compatibility and order/cart/stock assertions pass.
5. If outbox is approved, deploy its schema/publisher and worker in an explicitly
   compatible order; verify durable processing before relying on it for delivery.
6. Repeat in production only after explicit approval and an independently reviewed
   backup/restore plan. This audit does not authorize or perform that action.

### Rollback sequence

- If preflight or a statement fails before commit, verify the entire transaction
  rolled back, preserve logs/catalog comparison, correct the root cause, and retry only
  on staging.
- If commit succeeded but application deployment fails, keep checkout gated. Use a
  tested forward fix or restore the pre-migration snapshot with an explicit data-loss
  decision; do not assume a `DROP COLUMN`/function rollback preserves orders or
  idempotency state.
- If the app is live, first disable checkout, then restore a verified compatible code
  and DB pairing. A legacy six-argument RPC must not be re-exposed without a reviewed
  compatibility contract.

## Final readiness decision

**Staging execution is blocked pending evidence** for actual lineage/history, function
owners/ACLs, the old RPC and callers, policy expressions, effective grants, and runner
transaction behavior. Next.js typecheck/build and lint also remain blocked/unverified
until generated-file and lint configuration issues are addressed. No database or source
changes were made for this audit.
