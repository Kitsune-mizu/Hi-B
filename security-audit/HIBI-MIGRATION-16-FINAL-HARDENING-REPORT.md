# Migration 16 Final Hardening Report

## Status

Migration 16 and its application call sites have been hardened in the repository.
The migration has **not** been run, no active database was accessed, and no deployment,
commit, or push was performed. Staging readiness is **not established** until the
database-specific checks and concurrency tests below pass.

## Changes made

| File | Change |
|---|---|
| `script/sql/16_atomic_order_checkout.sql` | Added an explicit transaction, prerequisite/role/function-owner/policy preflight, a guard against the legacy six-argument RPC, checkout idempotency, cart-row-specific consumption, authenticated-cart write serialization, cancellation stock restoration, removal of signup-trigger changes, and cleanup of known legacy order policies. |
| `app/actions/orders.ts` | Sends a validated UUID idempotency key to the RPC and skips post-checkout notifications/email when the RPC reports a replay. |
| `components/checkout/checkout-form.tsx` | Persists a retry key in session storage, scoped to the authenticated user and cart snapshot, so uncertain retries reuse the same request key. |
| `app/actions/cart.ts` | Detects when checkout consumed a row before a delayed cart update, instead of reporting a false success. |
| `app/api/orders/[id]/invoice/route.ts` | Legacy invoices use persisted order-item prices and the recorded `orders.total_price`; they no longer infer historical tax or shipping from current product data or current shipping rules. New invoices retain their stored breakdown. |
| `lib/database-types.ts` | Added migration 16 order fields and the revised checkout RPC argument. |
| `tests/order-checkout-regressions.test.ts` | Added source-contract regressions for atomic/idempotent checkout, cart serialization, cancellation restock guards, RLS/grants, policy preflight, and legacy invoice totals. |
| `script/sql/README.md` | Documented lineage/prerequisites, the transaction-runner uncertainty, legacy RPC guard, and staging-only verification requirements. |

`script/sql2/` was not modified. The signup/admin provisioning function was removed
from migration 16; existing signup objects and existing admin rows are not changed by
this migration.

## Findings addressed

- **Cart concurrency:** checkout holds the customer row lock; authenticated cart
  insert/update/delete statements acquire the same lock. Checkout deletes only the
  cart row IDs captured into its order. A delayed update that finds the row consumed
  now returns a conflict to the caller.
- **Checkout retries:** each user/cart snapshot uses a persistent UUID key; a unique
  index and customer lock ensure a replay returns the original order, not a second
  order. Replay responses do not resend email/notifications.
- **Cancellation inventory:** a `BEFORE UPDATE` trigger restores inventory only on
  `canceled_request` → `cancelled`, and only for orders whose stock was deducted by
  this migration. It writes a restoration marker in the same transaction. Repeating
  the transition cannot restock twice. Legacy orders are deliberately not restocked
  because their deduction history is unverified.
- **Legacy policies:** all policy names found in the two repository SQL lineages are
  inventoried; known order/order-item policies are replaced, while any unrecognized
  policy causes a preflight error instead of being silently retained.
- **Function security:** migration role and existing relevant function owners are
  checked for `SUPERUSER`/`BYPASSRLS`; new definer functions use `pg_catalog, pg_temp`
  search paths, schema-qualified objects, and narrow execute grants. No function owner
  is changed speculatively.
- **Invoice history:** legacy tax and shipping are no longer reconstructed from live
  catalog values or current pricing rules.

## Validation results

| Check | Result |
|---|---|
| Focused order-checkout and security regression tests | **Passed: 15/15** |
| `git diff --check` | **Passed**; Git emitted only existing LF/CRLF normalization warnings. |
| TypeScript typecheck | **Blocked** by pre-existing conflict markers in `next-env.d.ts` (TS1185, lines 3, 5, and 7). This file was not changed. |
| ESLint | **Not completed**: no local ESLint executable is available; `npm exec` fetched ESLint 10, which cannot use the repository's legacy config without migration to `eslint.config.*`. No dependency or config was changed. |
| PostgreSQL migration execution | **Not run**, as required. |
| Live concurrency/RLS/permission tests | **Not run**; no staging database was available or accessed. Source-contract tests do not prove database concurrency behavior. |

## Remaining risks and staging gates

1. The target database schema, migration history, function owners, grants, and actual
   policies remain **Needs Validation**. Repository SQL is not proof of active schema.
2. The migration preflight intentionally aborts if the legacy six-argument
   `create_order_from_cart` overload exists. An operator must inspect its dependencies
   and retire it deliberately; migration 16 does not silently drop it.
3. Migration 16 supports only `script/sql/`. `script/sql2/` remains a separate,
   unsupported lineage and must not be combined with this file.
4. The repository has no configured migration runner. The explicit `BEGIN`/`COMMIT`
   must be verified with the actual staging execution mechanism, including forced
   failure and rollback.
5. Test `SECURITY DEFINER` owner privileges and effective table privileges on staging.
   The static owner preflight cannot prove production role configuration or prove that
   external policies/triggers have no side effects.
6. Confirm there are no privileged external/service-role cart writers that bypass the
   authenticated cart-write serialization path.
7. Test notification/email behavior after a committed checkout whose original request
   loses its response. Idempotency prevents duplicate sends on replay, but notifications
   are not an atomic outbox and can be missed if the original process stops after commit.
8. Resolve `next-env.d.ts` conflict markers and install/use the repository's intended
   ESLint version/configuration before claiming full type/lint/build validation.

## Required staging tests

Use a disposable database derived from the verified `script/sql/` lineage and a backup
or restorable snapshot. Do not run these against production.

1. Apply the full migration from a clean supported schema; verify all objects/policies.
2. Apply it to a representative existing schema; verify existing roles, orders,
   order-items, cart rows, invoices, and stock remain unchanged.
3. Force an error after DDL has begun; verify the runner rolls back every column,
   trigger, policy, grant, and index, then can safely retry.
4. Run two checkouts against one cart concurrently; verify one order, one stock
   deduction, and no duplicate order for the same idempotency key.
5. Race checkout against cart insert, quantity update, item removal, and clear-cart;
   verify captured rows are ordered and unprocessed/new rows are not silently deleted.
6. Retry after a committed checkout with the same key; verify the original order is
   returned, stock is not deducted twice, and notifications are not duplicated.
7. Approve a cancellation and repeat the status update; verify inventory restores
   exactly once. Reject a cancellation and cancel an older unmarked order; verify no
   inventory restoration occurs.
8. As customer/admin/anon/service role, test RPC execute grants, order and item SELECT,
   customer direct writes, admin status updates/deletes, and service-role access.
9. Verify both new and legacy invoices: new totals use stored breakdown; legacy total
   equals stored `orders.total_price` without inferred tax/shipping.
10. Record the exact database lineage and the actual runner's transaction behavior.

## Deployment and recovery

1. Back up the staging/target database and record the applied migration history.
2. Verify `script/sql/` lineage, prerequisites, known policy inventory, and function
   owners/grants; resolve any preflight abort manually before re-running.
3. Apply the entire migration in the verified transactional runner and verify every
   object, privilege, policy, and trigger before deploying application code that calls
   the seven-argument RPC.
4. Deploy the application immediately after successful verification; do not leave a
   rolling deployment using the retired six-argument RPC.
5. On failure, stop deployment and restore the transaction/snapshot if atomic rollback
   did not occur. Prefer a reviewed forward recovery for post-commit issues; do not drop
   columns or markers that may contain order/retry/restoration state without a data
   review.
