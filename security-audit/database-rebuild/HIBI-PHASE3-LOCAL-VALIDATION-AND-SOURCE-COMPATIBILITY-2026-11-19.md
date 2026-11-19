# Hikaru Bouken — Phase 3 Local Validation & Source Compatibility

**Status: BLOCKED for database validation.** The application compatibility
changes and offline checks are complete, but this environment has no Supabase
CLI, Docker, or `psql`. No database was created, connected to, or modified.
Phase 4 must not proceed until the database checks below pass in a disposable
local Supabase environment.

## Safety and scope

- No `--linked`, `--remote`, or `--db-url` command was run.
- No migration or SQL was executed.
- No project Supabase configuration was added, and the legacy SQL folders were
  left untouched.
- No dependency or package manifest was changed.
- No commit, push, or deployment was performed.
- The production build used placeholder localhost Supabase settings. Next.js
  reported `.env.local` as an environment file; its contents were not inspected
  or printed, and the Supabase URL/key variables were overridden in the build
  process. No Supabase connection was made.
- The existing `next-env.d.ts` was restored byte-for-byte after Next.js
  regenerated it during the build. Its committed conflict markers therefore
  remain in the workspace.

## Source changes

| File | Change |
|---|---|
| `app/actions/auth-actions.ts` | Session validation now reads `email_confirmed_at` only from Supabase Auth, not the profile table. |
| `app/actions/notification-preferences.ts` | Preference types preserve nullable values. Updates are allow-listed, validate supported values, preserve omitted fields, accept explicit `NULL`, lazily create a missing row, and retry concurrent inserts. No preference defaults were added. |
| `lib/helpers/security-helpers.ts` | Removed the session-client `audit_logs` write. |
| `lib/helpers/security-audit.ts` | Added a server-only audit writer using the trusted admin client; database errors are surfaced. No in-repository caller of the former logger was found. |
| `app/api/orders/[id]/invoice/route.ts` | Invoice item names prefer `product_name_snapshot` and retain the live product-name fallback for legacy orders. Existing recorded totals and nullable-breakdown behavior are preserved. |
| `app/account/settings/page.tsx` | Payment settings now query the compatibility view used by the payment API. |
| `supabase/migrations/20261119090300_trusted_functions_and_triggers.sql` | Expanded the compatibility view with the API/settings field aliases and mapped writes to the canonical payment table. |
| `supabase/migrations/20261119090400_rls_and_grants.sql` | Adds `orders` and `notifications` to `supabase_realtime` if absent. |
| `app/api/cron/check/route.ts` | Removed an unsupported `pg_extension` RPC call; response now states cleanup/cron are not enabled by this rebuild. |
| `supabase/migrations/README.md` | Documents the Realtime publication and payment-view contract. |
| `tests/database-rebuild-compatibility.test.ts` | Added offline checks for schema mapping, auth/profile contract, roles, nullable preferences, audit path, invoice snapshots, payment view, Realtime, checkout, and RLS. |
| `tests/order-checkout-regressions.test.ts`, `tests/security-regressions.test.ts` | Pointed migration assertions at the canonical `supabase/migrations/` chain rather than archived SQL. |

`lib/database-types.ts` was **not regenerated**: that requires the unavailable
local Supabase database and CLI. The checked-in type file remains incomplete
relative to the clean schema.

## Validation results

| Check | Result | Evidence / limitation |
|---|---|---|
| Supabase CLI / local database | **BLOCKED** | `supabase`, Docker, and `psql` executables are unavailable. |
| Empty-database build, migration apply, clean rebuild | **BLOCKED** | No local PostgreSQL/Supabase instance was available. |
| SQL static parse | **PASS, limited** | `pglast` parsed 182 statements across six migrations and `seed.sql`. This does not compile PL/pgSQL bodies or validate PostgreSQL catalog/runtime behavior. |
| Static schema checks | **PASS, limited** | 17 distinct public tables have RLS enabled; seven `SECURITY DEFINER` functions have fixed `search_path`; no cleanup schedule or Storage bucket DDL exists. Function ownership and effective grants remain unverified at runtime. |
| Application table-name mapping | **PASS, limited** | All literal `.from("...")` references in app/lib/components/hooks matched a table or view in the clean migrations. This does not validate every selected/updated column or runtime RLS result. |
| Offline regression tests | **PASS** | `node --import tsx --test tests/*.test.ts`: 25 passed, 0 failed. These are unit/static-source tests, not database integration tests. |
| TypeScript | **PARTIAL** | The normal `tsc --noEmit` fails on conflict markers in `next-env.d.ts` (lines 3, 5, 7). A compiler-API check excluding that file passed for 233 project files. |
| Production build | **PASS** | Next.js 16.2.6 compiled and generated all app routes. The build regenerated the invalid `next-env.d.ts` temporarily; the original file was restored as required. |
| ESLint | **BLOCKED** | `npm run lint` fails because `eslint` is not installed/available. No dependency was added. |
| Generated database types | **BLOCKED** | `supabase gen types` cannot run without the CLI and local database. |
| Migration rollback / failure recovery | **BLOCKED** | No migration runner or disposable database was available; atomic recovery is not claimed. |
| Storage | **N/A / Needs Validation** | No Supabase Storage API calls were found and no bucket is created by these migrations. There is no Storage feature to exercise in this source version. |
| Realtime | **Static only** | `orders` and `notifications` are published by migration 5; actual publication availability, RLS delivery, and subscriptions need local runtime tests. |

## Compatibility findings and remaining risks

1. **RPC gap — `decrement_stock`:** checkout and cancellation RPC names match
   the clean schema. `lib/helpers/stock-helpers.ts` still contains two
   `decrement_stock` calls, but the migration intentionally does not define
   this second stock-writing path. No in-repository caller of `deductStock()`
   was found; do not add another stock RPC or remove the export until external
   consumers are ruled out.
2. **Account cleanup remains unresolved:** no cleanup schedule is created by
   the migrations. The existing cleanup endpoint still deletes unverified
   accounts after five minutes when invoked with its secret. External scheduler
   usage and an approved retention period were not available for verification.
   Do not configure or deploy a caller until both are confirmed.
3. **Admin provisioning:** static checks confirm signup specifies `customer`,
   the role guard does not trust metadata, and `provision_user` is restricted to
   `service_role`. Runtime signup, role-escalation, and provisioning behavior
   has not been tested.
4. **Database types:** `lib/database-types.ts` was not generated from the clean
   schema. Regenerate it locally and typecheck all query/view/RPC shapes before
   relying on it.
5. **Migration runner and atomicity:** validate each migration's actual CLI
   transaction behavior, failed-migration recovery, reset/rebuild, and
   `supabase_realtime` publication prerequisites. The SQL parser alone cannot
   prove these properties.
6. **Features without a writer or backing service:** profile entries are read
   by checkout but no writer was found. Storage is not used. These are not
   validated as end-to-end features.
7. **Payment settlement:** the schema stores payment metadata only and does not
   assert card settlement. No payment-provider settlement integration was
   verified in this local-only phase.

## Required next actions before Phase 4

1. Provide Docker and Supabase CLI in an isolated local environment, with no
   linked/remote project configuration.
2. Reset/build a disposable database from the six migrations, then repeat from
   empty; inject a controlled migration failure and verify the runner's
   rollback/recovery behavior.
3. Run database integration tests for signup/admin role protection, customer
   and admin RLS, RPC permissions, payment-view insert/update/delete,
   notification `NULL`/partial updates, checkout concurrency/idempotency,
   cancellation stock restoration, invoice snapshots, and Realtime.
4. Generate `lib/database-types.ts` from that local schema and run typecheck.
5. Resolve the `decrement_stock` external-consumer question, cleanup scheduler
   and retention policy, and profile-entry writer decision.
6. Provide the ESLint executable/configuration, rerun lint, and resolve or
   regenerate `next-env.d.ts` through the approved Next.js workflow.

**Phase 3 is not fully complete. Stop here and wait for approval before Phase 4.**
