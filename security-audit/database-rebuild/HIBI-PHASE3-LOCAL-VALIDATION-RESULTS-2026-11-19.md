# Hikaru Bouken — Phase 3 Local Validation Results

**Status: PARTIALLY VALIDATED — NOT READY FOR PHASE 4 SIGN-OFF**

## Scope and safety

- Workspace: `A:\Hibi`; the local Supabase project ID is `Hibi`.
- Supabase CLI 3.2.0 and Docker Desktop 29.9.3 were used with local PostgreSQL
  17.12 at `127.0.0.1:54322`.
- No `--linked`, `--remote`, or `--db-url` target was used. No staging or
  production project was accessed.
- Only the disposable local database was changed. No credentials or user data
  were included in this report.
- `supabase db reset --no-seed` left the local database rebuilt from the six
  official migrations, with zero synthetic users, products, orders, cart rows,
  payment methods, or audit rows.
- No migration was deployed; no commit or push was made.

## Migration and schema results

All six migrations applied successfully in order, and the final `migration list`
contains exactly these local versions:

1. `20261119090000_foundation.sql`
2. `20261119090100_core_tables.sql`
3. `20261119090200_account_support_tables.sql`
4. `20261119090300_trusted_functions_and_triggers.sql`
5. `20261119090400_rls_and_grants.sql`
6. `20261119090500_atomic_checkout.sql`

`supabase db reset --no-seed` succeeded twice, including after the rollback
experiment. Final catalog inventory: 17 public application tables, RLS enabled
on all 17, 25 policies, and 12 non-internal triggers. `supabase db lint
--level error --fail-on error` passed with no schema errors.

### Migration failure rollback

A temporary local-only probe migration created a table and then deliberately
failed with division by zero. The CLI returned an error; read-only catalog
checks confirmed that neither the probe table nor its migration-history entry
remained. The probe file was removed, and the clean reset reapplied exactly the
six official migrations. This verifies failed-file rollback for the local
Supabase CLI 3.2.0 runner on PostgreSQL 17.12.

## Security and runtime validation

Catalog checks found:

- All seven `SECURITY DEFINER` functions are owned by `postgres` and use the
  fixed `search_path` `pg_catalog, pg_temp`.
- `create_order_from_cart` and `request_order_cancellation` are executable by
  `authenticated`, not `service_role`; `provision_user` is executable only by
  `service_role`.
- The payment compatibility view is `security_invoker=true` and has its
  write-through trigger. Public sequence count is zero; the schema uses UUID
  defaults rather than public sequences.
- Authenticated users lack `UPDATE` privilege on `users.role` and
  `orders.total_price`, and lack direct `INSERT` on orders. `orders.status`
  has column-level update privilege, but the row policy limits that workflow
  to admins.
- Customer and admin RLS behavior was also exercised through local Auth and
  PostgREST requests. The local role-membership inventory contained only
  Supabase/PostgreSQL service-role relationships; no credential fields were
  queried.

Twenty-four synthetic local API assertions passed. They covered:

- Admin metadata supplied at Auth-user creation does not promote the profile
  when the trusted provisioning request specifies `customer`; trusted
  `service_role` provisioning can separately create an admin.
- Customer role escalation and direct product/order writes are rejected;
  customer isolation and admin order access behave as expected.
- Signup provisioning creates nullable notification preferences. A partial
  preference update changes only the supplied field and preserves other `NULL`
  values.
- The payment compatibility view accepts a masked card value and stores only
  the last four digits in the canonical table.
- Two concurrent checkout requests with the same idempotency key return one
  created order and one retry result. Server-calculated subtotal, tax, shipping,
  total, product-name snapshot, and stock deduction matched expectations.
- A cart insertion concurrent with checkout was either included in the order or
  retained in the cart, with no lost item.
- Customer cancellation, admin approval, stock restoration, and repeated
  cancellation were exercised; stock was restored exactly once.

The authenticated invoice route was tested through the built local application
with synthetic profile and product names containing HTML markup. The response
escaped those values, used the persisted product snapshot and recorded order
total, and included the expected Content Security Policy.

## Application and toolchain validation

| Check | Result | Notes |
|---|---|---|
| Offline regression tests | **PASS** | 25 passed, 0 failed. |
| TypeScript source check | **PASS, scoped** | Compiler API check passed for 227 source files, excluding the existing conflicted `next-env.d.ts` and generated `.next` files. |
| Production build | **PASS** | Next.js 16.2.6 compiled and completed TypeScript, page generation, and route optimization. Build used placeholder localhost Supabase settings, not a remote project. |
| ESLint | **BLOCKED** | `npm run lint` fails because `eslint` is not installed or available. No dependency was added. |
| Database types | **PASS** | Types were generated from the local database and installed in `lib/database-types.ts`; the existing `ProfileEntry` export was preserved. |
| Local Auth and REST | **PASS** | Local Auth and PostgREST health endpoints responded; synthetic API tests passed. |
| Realtime | **PARTIAL** | `orders` and `notifications` are in the publication and the local Realtime container was healthy; a live client subscription/delivery test was not run. |
| Storage | **N/A / NOT TESTED** | No Storage API use or bucket exists in this source version; Storage was not started. |
| Cron cleanup | **NOT ENABLED** | No cleanup schedule was enabled or tested. |

`next-env.d.ts` contains pre-existing conflict markers in the tracked baseline.
Next.js regenerated it during build; its original tracked bytes were restored
afterward. A standalone `tsc --noEmit` against that conflicted file therefore
remains unsuitable until the repository conflict is resolved. A development
server attempt also returned 404 for API requests; the built production server
registered the routes, returned 401 without authentication, and passed the
authenticated invoice test. The development-server discrepancy was not
isolated.

## Source changes and remaining compatibility items

Phase 3 source compatibility changes remain uncommitted in the worktree,
including the auth timestamp, nullable notification preferences, trusted audit
writer, invoice snapshot/total behavior, payment-view usage, cron response,
generated database types, and regression tests. No source changes were made to
the legacy SQL archives.

Items that still require resolution or confirmation before deployment:

1. ESLint cannot be validated until the repository's ESLint executable and
   compatible configuration are available.
2. Resolve the existing `next-env.d.ts` conflict through the repository's
   approved workflow; do not rely on build-time regeneration to hide it.
3. `lib/helpers/stock-helpers.ts` still contains `decrement_stock` RPC calls
   with no matching function in the new schema. No in-repository caller was
   found; confirm whether an external consumer exists before changing that
   contract.
4. Confirm the account-cleanup retention period and any external scheduler;
   cleanup remains disabled.
5. Decide whether profile-entry records need a writer in addition to checkout's
   existing reads.
6. No payment-provider settlement behavior was verified. A `card` selection
   does not itself constitute settlement.
7. Realtime delivery, the complete Next.js signup action, and external services
   remain outside the exercised local integration coverage.

## Decision

The migration chain, rollback behavior, core RLS/RPC behavior, checkout,
idempotency, stock restoration, notification `NULL` handling, payment masking,
invoice rendering, generated types, regression tests, and production build
passed on the disposable local environment. Phase 3 is **not fully signed off**:
ESLint is blocked, the tracked Next declaration conflict remains, and the
compatibility questions above require resolution or explicit acceptance.

**Do not proceed to Phase 4 yet.**
