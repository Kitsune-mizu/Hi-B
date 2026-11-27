# Hikaru Bouken database migrations (draft)

`supabase/migrations/` is the forward-only migration sequence designed for the **Supabase CLI development workflow** (`supabase start`, `supabase db reset`, `supabase test db`).

> [!NOTE]
> The primary, canonical baseline for rebuilding the Hibi database manually from scratch is located in `script/database/`.
> The migration files in this directory are maintained in complete logical alignment with that canonical baseline so that both deployment mechanisms produce identical database schemas, constraints, and security models.

## Migration order and dependencies

| Order | Migration | Purpose / dependency |
|---|---|---|
| 1 | `20261119090000_foundation.sql` | Verify Supabase roles/Auth helpers; create and lock down `private`. No extra extension is required on PostgreSQL 15+. |
| 2 | `20261119090100_core_tables.sql` | Create users, products, cart, wishlist, orders, order items, profile entries, reviews, constraints, and indexes. Depends on 1. |
| 3 | `20261119090200_account_support_tables.sql` | Create canonical metadata-only payment methods, notifications, nullable notification preferences, histories, and audit/event tables. Depends on 2. |
| 4 | `20261119090300_trusted_functions_and_triggers.sql` | Add admin predicate, price/stock validation, role guard, timestamps, trusted provisioning, and the `saved_payment_methods` compatibility view. Depends on 2–3. |
| 5 | `20261119090400_rls_and_grants.sql` | Enable RLS, define grants/policies, and publish orders/notifications to Supabase Realtime. Depends on 1–4. |
| 6 | `20261119090500_atomic_checkout.sql` | Add cart serialization, seven-argument checkout RPC, cancellation RPC, and idempotent stock restoration. Depends on 1–5. |

Dependency graph:

```text
90000 foundation
  └─ 90100 core tables
       └─ 90200 account/support tables
            └─ 90300 trusted functions/triggers
                 └─ 90400 RLS/grants
                      └─ 90500 checkout/cancellation
```

Each file is one migration unit. Only transactional DDL is used; there are no
`CREATE INDEX CONCURRENTLY` statements, external calls, seed writes, or scheduled
jobs inside the migration chain. Supabase CLI 3.2.0 was exercised against local
PostgreSQL 17.12: a deliberately failing migration that created a probe table
before its error left neither the table nor a migration-history entry. A subsequent
clean reset reapplied exactly these six migrations. This verifies rollback behavior
for this local runner; it is not evidence of deployment to staging or production.

## Deliberate omissions

- No `pg_cron`, cleanup route schedule, or account-deletion automation is enabled.
  Cleanup remains disabled pending an approved retention age.
- No Storage bucket/policies are created because source uses image URLs and no
  Supabase Storage API was found.
- No card settlement, payment status, provider token, PAN, or CVV is stored.
- No admin/customer Auth accounts are seeded. Admin provisioning is separated from
  fixture data and is only available to `service_role`/a trusted database operator.
- `supabase/seed.sql` is optional development data and is not a migration. It inserts
  only product fixtures based on existing legacy test fixtures.
- No coupon, coupon usage, category, shipping-method, or user-session tables are
  included; the current application has no corresponding runtime table calls.

## Security notes

- `public.users.role` defaults to `customer`; a trigger overrides inserts to customer
  unless the trusted provisioning function sets a transaction-local authorization
  marker. Ordinary authenticated users cannot update the role column.
- No `auth.users` profile-creation trigger is installed. Current signup creates an
  Auth user and then explicitly inserts `public.users`; adding a profile-creation
  trigger without changing signup would cause a duplicate-key failure.
- `public.provision_user(uuid,text,text)` is executable only by `service_role` and
  records role changes in `admin_audit_log`.
- `public.create_order_from_cart` and `public.request_order_cancellation` are
  SECURITY INVOKER RPC facades. Their SECURITY DEFINER implementations live in
  the unexposed `private` schema. Order and order-item direct customer INSERT
  privileges are absent.
- The `saved_payment_methods` view writes to the one `payment_methods` table and
  provides the field aliases used by payment APIs and account settings. It rejects
  any card number other than a masked `****-****-****-NNNN` value. Only the last
  four digits are stored.
- The RLS/grants migration adds `orders` and `notifications` to the standard
  `supabase_realtime` publication when they are not already present.
- `notification_settings` preference columns are nullable and have no defaults.
  `NULL` means unset/unknown and must not be interpreted as user consent/refusal.
- Local catalog checks found all `SECURITY DEFINER` functions owned by `postgres`
  with a fixed `search_path` of `pg_catalog, pg_temp`. Deployment environments still
  require their own authorized compatibility checks.

  The source changes required for runtime compatibility are documented separately in
  `security-audit/database-rebuild/HIBI-PHASE2-SOURCE-COMPATIBILITY-PLAN-2026-11-19.md`;
  none are applied as part of this migration draft.

## Development-only seed

Run `supabase/seed.sql` only against a disposable local database after the migration
chain succeeds. Fixture prices are copied from the repository's old development seed;
they are not production price policy. The script creates no users, credentials, admin
roles, or notification choices.

## Testing and Verification

Run the test suite to verify migration and baseline integrity:

```powershell
npm test
npx tsc --noEmit
```
