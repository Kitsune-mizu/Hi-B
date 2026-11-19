# Hikaru Bouken — Phase 2 Database Migration Draft

**Status: DRAFT — not executed; Phase 3/local validation has not started.**
**Target:** a new disposable Supabase training project only.
**Official migration source:** `supabase/migrations/`.

No source application file, legacy SQL file, remote Supabase project, or database was
changed. No migration, SQL, CLI remote command, deployment, commit, or push was run.
`script/sql/` and `script/sql2/` remain archived and untouched. The user-provided
`t` file describes later Phase 3 and Phase 4 tasks; neither phase was performed.

## 1. New files

| File | Purpose |
|---|---|
| `supabase/migrations/20261119090000_foundation.sql` | Supabase prerequisites and private schema |
| `supabase/migrations/20261119090100_core_tables.sql` | Core identity/catalog/commerce schema, constraints, indexes |
| `supabase/migrations/20261119090200_account_support_tables.sql` | Payment, notification, preference, history, and audit tables |
| `supabase/migrations/20261119090300_trusted_functions_and_triggers.sql` | Admin predicate/provisioning, role guard, timestamps, saved-payment compatibility API |
| `supabase/migrations/20261119090400_rls_and_grants.sql` | RLS policies and role/table/column privileges |
| `supabase/migrations/20261119090500_atomic_checkout.sql` | Atomic checkout, idempotency, cancellation, stock restoration |
| `supabase/migrations/README.md` | Migration dependencies, omissions, security assumptions, use notes |
| `supabase/seed.sql` | Optional product-only local fixtures; not a migration |
| `security-audit/database-rebuild/HIBI-PHASE2-DATABASE-MIGRATIONS-DRAFT-2026-11-19.md` | This compatibility/readiness report |
| `security-audit/database-rebuild/HIBI-PHASE2-SOURCE-COMPATIBILITY-PLAN-2026-11-19.md` | Separate source-only compatibility changes; not implemented |

No `supabase/config.toml` or CLI dependency was added. The local Supabase CLI
configuration/runner must be selected and validated in Phase 3.

## 2. Migration order and dependency

```text
20261119090000_foundation
  → 20261119090100_core_tables
  → 20261119090200_account_support_tables
  → 20261119090300_trusted_functions_and_triggers
  → 20261119090400_rls_and_grants
  → 20261119090500_atomic_checkout
```

Each migration has a header documenting its purpose and prerequisite. The chain is a
fresh Supabase baseline, not an upgrade path for either legacy SQL directory or an
existing populated database. The files avoid non-transactional DDL and side effects.
The exact Supabase CLI transaction wrapper, failure rollback, PostgreSQL version, and
`SECURITY DEFINER` owner are **Needs Validation**; no atomicity or rebuild claim is
made until Phase 3 tests the exact local runner.

## 3. Final ERD

```mermaid
erDiagram
  AUTH_USERS ||--|| USERS : "id; Auth-managed"
  USERS ||--o{ CART : owns
  PRODUCTS ||--o{ CART : selected
  USERS ||--o{ WISHLIST : owns
  PRODUCTS ||--o{ WISHLIST : saved
  USERS ||--o{ USER_PROFILE_ENTRIES : saves
  USERS o|--o{ ORDERS : "nullable user reference"
  ORDERS ||--|{ ORDER_ITEMS : contains
  PRODUCTS o|--o{ ORDER_ITEMS : "nullable product reference; name/price snapshot"
  USERS ||--o{ REVIEWS : authors
  PRODUCTS ||--o{ REVIEWS : receives
  ORDERS o|--o{ REVIEWS : "optional reference"
  USERS ||--o{ NOTIFICATIONS : receives
  USERS ||--o| NOTIFICATION_SETTINGS : configures
  USERS ||--o{ PAYMENT_METHODS : owns
  USERS ||--o{ LOGIN_HISTORY : events
  USERS ||--o{ PASSWORD_HISTORY : events
  USERS o|--o{ AUTH_LOGS : subject
  USERS o|--o{ VERIFICATION_LOGS : subject
  USERS o|--o{ ADMIN_AUDIT_LOG : actor
  USERS o|--o{ ADMIN_AUDIT_LOG : target
```

`auth.users` remains platform-managed. `saved_payment_methods` is an updatable
compatibility **view** over the single physical `payment_methods` table, not a second
payment store. No Storage bucket or cron job is required by verified application
usage, so none is created.

## 4. Behavior carried into SQL

- Signup roles are forced to `customer` by a `public.users` trigger unless the
  service-role-only provisioning function authorizes the role change. Signup metadata
  is not read for authorization. Existing admins are not mass-updated.
- Customer profile updates are column-limited; role changes use
  `public.provision_user(uuid,text,text)`, which requires the trusted path and writes
  an audit event.
- Checkout uses seven RPC arguments, derives the customer from `auth.uid()`, locks
  the user's cart/product rows, validates active items and stock, applies only the
  selected checkout price rule, and atomically creates the order/items, deducts stock,
  and deletes only captured cart rows.
- Checkout idempotency key is unique per user. Repeating a committed request returns
  the original order; it does not create another order or repeat notifications.
- Approved cancellation (`canceled_request` → `cancelled`) restores stock only for
  marked checkout orders and only once. Customer cancellation remains limited to
  `pending` and `confirmed`.
- Totals use USD cents, 8% checkout tax, standard `$10.99`, express `$24.99`, and free
  shipping for subtotal `>= $100`. Card selection is not settlement proof.
- Notification preference columns are all nullable with no boolean/text defaults.
  Signup inserts only `user_id`; omitted preferences remain NULL/unset.
- Payment storage contains only metadata and four-digit card suffixes; no PAN, CVV,
  gateway token, or settlement state.
- Cleanup remains disabled. No cron schedules, Storage objects, or privileged seed
  accounts are created.

## 5. Source compatibility and separate Phase 3 work

The schema draft does not change application source. The following items must be
reviewed before using the rebuilt database with the current app:

| Source contract | Draft handling | Required separate source action / risk |
|---|---|---|
| Signup explicitly creates `auth.users`, then inserts `public.users` with role `customer`. | No `auth.users` profile-creation trigger is installed, avoiding a duplicate profile insert. A `public.users` trigger guards role writes. | Keep current signup flow or separately approve a switch to an Auth profile trigger. |
| `/api/payment-methods` uses `saved_payment_methods`; settings reads legacy aliases from `payment_methods`. | One physical `payment_methods`; masked generated aliases and a `security_invoker` view with owner-checked write trigger provide compatibility. | Validate view writes/returns with actual Supabase/PostgREST in Phase 3. Full PAN is rejected and never stored. |
| Notification actions cast results to non-nullable `NotificationPreferences`; handwritten DB types omit its fields. | Database columns are nullable/default-free. | Update `lib/database-types.ts` and `app/actions/notification-preferences.ts` to model null, preserve unset state, validate the frequency enum, handle missing-row updates, and distinguish omitted fields from explicit NULL. Render unset explicitly in any future UI. |
| Signup and lazy notification-row creation insert only `user_id`. | Supported by nullable preference columns and generated technical ID/timestamps. | Test insert/RLS and concurrent lazy-create; current signup logs an insert error and continues. |
| `validateUserSession` selects `email_confirmed_at` from `public.users` although it returns the Auth Admin value and the field is not an authoritative profile field. | No duplicate confirmation timestamp is created on `public.users`. | Remove `email_confirmed_at` from that profile SELECT or coordinate a deliberate synchronization contract before using the clean schema. |
| `logSecurityEvent` inserts `public.audit_logs` through a session client, while audit table writes are service-role-only. | Keep the `public.audit_logs` insert contract and `source` column; restrict writes to trusted server. | Change `lib/helpers/security-helpers.ts` to use a trusted server client or approved narrow RPC; current write otherwise fails under RLS. |
| Invoice joins the live product name and does not read `product_name_snapshot`; it also renders null legacy shipping as `FREE`. | Checkout stores item name and unit-price snapshots; old totals/breakdowns remain nullable where applicable. | Update `app/api/orders/[id]/invoice/route.ts` to prefer historical item names and omit unknown subtotal/tax/shipping breakdowns rather than interpreting NULL as zero/free. Keep the saved `total_price` unchanged. |
| `user_profile_entries` is read by checkout, with no writer found. | Table and owner RLS are included. | Saved-entry creation/editing remains unavailable until a source writer/UI is approved. |
| `decrement_stock` exists only as a helper reference; no call site was found. | No independent stock-decrement RPC is created, avoiding a second checkout stock path. | Confirm/remove or migrate the unused helper in a separate source change; verify no external caller before exposing any stock RPC. |
| Notification sending has no preference-aware dispatcher; checkout side effects happen after commit. | No notification preference delivery policy or cron worker is invented. | Decide NULL delivery behavior before adding a preference-aware dispatcher; outbox remains a future reliability decision. |
| Admin status route writes directly to `orders`. | RLS limits updates to admin and only `status`/`cancel_reason`; terminal-order deletion is limited to delivered/cancelled. Stock restoration is trigger-protected. | Exact admin transition graph remains **Needs Confirmation**; current SQL enforces the existing status vocabulary and cancellation request restriction without inventing a full transition graph. |

## 6. Needs Confirmation / compatibility risks

1. **Order status graph:** source supports multiple statuses and direct admin updates;
   exact permitted transitions and whether `confirmed` has payment significance remain
   unresolved. SQL does not assert settlement and does not invent a full transition
   graph.
2. **Discount behavior:** checkout uses a positive discount strictly below base price;
   a higher discount value is ignored. Product admin/tax/payment-method behavior outside
   checkout remains descriptive and needs product-owner confirmation.
3. **Payment:** no gateway/webhook/settlement evidence is present. `card` is a method
   choice only. No `paid` state or provider secret is created.
4. **Product fixtures:** `supabase/seed.sql` reuses three price/stock fixtures from the
   archived testing seed. These are development fixtures, not approved catalog prices.
5. **Account deletion/history retention:** foreign-key behavior preserves orders with
   nullable user and cascades user-owned cart/history/settings; security-log retention
   still needs an approved policy.
6. **Profile entries:** table is included, but primary-entry uniqueness and write
   workflow remain unresolved.
7. **Migration runner:** no Supabase CLI configuration is present in the workspace.
   The exact local version, transaction behavior, clean build, and forced-failure
   recovery remain untested.
8. **Database state:** no active staging/production project was inspected. These files
   must only be exercised on a new disposable local project first.

## 7. Validation performed

- Reviewed current Phase 1 design, application RPC calls and the legacy migration 16
  checkout semantics before writing the draft.
- Confirmed `create_order_from_cart` uses seven parameters and its JSON return shape
  matches the current parser.
- Confirmed card API masks the submitted number before database insertion; the draft
  independently rejects unmasked values at its compatibility view.
- Confirmed source explicitly inserts signup profile and notification row; draft avoids
  a conflicting Auth profile trigger and allows sparse preferences.
- Confirmed current code has no Supabase Storage usage and no active caller for
  `decrement_stock`.
- Static SQL grammar check with `pglast` parsed all six migration files and the seed
  file. This is not a PostgreSQL execution; PL/pgSQL bodies were not compiled by a
  server. `psql` and Supabase CLI are unavailable; no database test runner was used.
  Phase 3 must perform actual syntax/build/integration tests and document failures
  accurately.

## 8. Phase 3 gate

Do not treat this draft as ready for deployment or an existing database. Before any
Phase 3 testing, confirm the local Docker/Supabase CLI setup and use only a disposable
local database. Test clean reconstruction, migration failure rollback, signup/admin
roles, view security, RLS/grants, concurrent checkout/cart updates, idempotency,
stock restoration/double cancellation, historical invoices, and source compatibility.
No remote/linked project or production/staging database is authorized.
