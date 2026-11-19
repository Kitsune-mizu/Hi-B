# Hikaru Bouken — Database Rebuild
## Phase 1: Application Analysis & Database Architecture Design

**Status: DESIGN ONLY — awaiting explicit approval.**
**Workspace:** `A:\Hibi`
**Scope:** source-driven feature inventory, mapping to database contracts, reconciliation
of `script/sql/`, `script/sql2/`, migration 16, and previous database/security audits.

No source or SQL was changed, no migration was created or run, and no Supabase/database
was accessed. The environment file was not read. This report describes repository
contracts, not a live database state.

## 1. Executive summary

The application is a Supabase-backed Next.js commerce application. Its actual
database-facing feature set includes accounts and roles, product catalog/admin
management, cart and wishlist, checkout/orders, cancellation, invoices, reviews,
notifications/preferences, saved payment details, login/password history, security
events, admin analytics, Realtime subscriptions, and an unverified-account cleanup
flow.

The two SQL directories are not equivalent migration histories. `script/sql/` is an
incremental setup plus later updates and migration 16; `script/sql2/` is a separate
consolidated snapshot with some later columns/tables folded into core SQL and a
combined admin/test setup. Migration 16 documents support for `script/sql/` only.
Neither path is proven to match any active database.

The source and SQL currently disagree on several live contracts:

- The app reads `user_profile_entries`, `saved_payment_methods`, and `audit_logs`, none
  of which are defined by either SQL lineage.
- Account settings read `payment_methods` with a different set of columns from the
  SQL definition. A separate payment-method API uses the absent `saved_payment_methods`.
- The app expects more `notification_settings` preference columns than the SQL table
  defines.
- The app reads `users.email_confirmed_at` in one auth helper, but the profile table
  does not define it; the authoritative timestamp is in Supabase Auth.
- Product code uses `image_urls`; the SQL1 path only adds it in later migrations, and
  the handwritten TypeScript database type is incomplete.
- Decision recorded: checkout tax is flat 8%; standard shipping is `$10.99`, express
  is `$24.99`, and shipping is free when subtotal `>= 100`; overnight shipping is not
  part of the selected contract. These match checkout/RPC source. Other helpers and
  product fields still contain conflicting alternatives that must not override this
  selected checkout contract.
- Checkout records `card` or `cod` and initially creates a `pending` order. No gateway,
  payment webhook, settlement evidence, or payment status was found. A card selection
  must not be interpreted as a successful charge.
- Currency decision recorded: USD with two decimal places. Monetary calculations and
  stored order snapshots use cent precision; no exchange-rate behavior is in scope.
- Supabase Storage APIs are not used in source. Product images are represented as URL
  strings; no bucket/policy requirement is evidenced.

### Recommendation

Use one canonical, source-aligned schema and one versioned migration lineage. Keep
Supabase-managed `auth` objects out of the rebuild. Treat SQL files as historical
evidence, not a schema to concatenate. Decisions supplied after the initial design are
recorded in section 11. Notification preference fields are designed as nullable and
default-free, so signup does not need invented values. Source type/UI compatibility
and a future notification-dispatch policy remain open; do not generate or apply SQL
until final design approval. Until settlement integration is identified, the database
must store payment method as a choice only and must not assert that a card payment is
settled.

## 2. Scope and evidence method

The source inventory covered the workspace's application pages, components, API
routes, server actions, contexts, hooks, Supabase helpers/types, tests, SQL files, and
the prior database/security reports. Repository searches enumerated Supabase
`.from(...)`, `.rpc(...)`, Auth Admin, Realtime, Storage, payment, cron, and role
references. Key implementation files reviewed include:

- `app/actions/`, `app/api/`, account/admin/checkout/product pages, and
  `contexts/{auth,cart,notification}-context.tsx`
- `lib/supabase/`, `lib/database-types.ts`, pricing/shipping/tax/stock/security/
  notification/email helpers, and Realtime hooks
- both SQL lineages, migration 16, prior database audit/readiness/hardening reports

No runtime query, staging catalog, migration ledger, Supabase project configuration, or
active storage/cron inventory was available. All runtime existence/permissions and
deployment claims remain **Needs Validation**.

## 3. Application feature inventory and database mapping

| Feature | Source behavior / data contract | Database object needed | Notes |
|---|---|---|---|
| Authentication, signup, email verification, login/logout, password update | Supabase Auth sessions/Admin API; app reads and writes `public.users`; auth activity goes to `auth_logs`; password/login events go to history tables | Supabase-managed `auth.users`; `public.users`; `auth_logs`, `login_history`, `password_history`; signup trigger | New profile role must be hard-coded `customer`, never copied from user metadata. Auth confirmation timestamp remains authoritative in Auth. |
| Profile/account settings | Reads and updates profile name, phone, address; displays login/password history and saved payment methods | `users`, `login_history`, `password_history`, canonical payment-method table | Account settings currently expects payment-method columns not present in the SQL definition. |
| Checkout saved name/phone/address choices | Checkout reads `user_profile_entries` by `user_id`, `entry_type`, `is_primary`, and `entry_value`; the UI selects a phone/name/address | `user_profile_entries` | No SQL definition or app CRUD writer was found. Need confirm where entries are created/edited before deciding ownership and constraints. |
| Product catalog/search/filter/details/home | Public product listing/details, search/filter/order, related products; product fields include slug/name/brand/category/price/discount/stock/images/tags/tax/payment methods/active | `products` | `category` is a text field in current app, not a `categories` table relation. Product `tax_rate` and `payment_methods` are edited by admin but are not enforced by the current checkout RPC. |
| Admin product management | Admin CRUD on products, including image URL arrays, price, discount, stock, category text, tax rate, and allowed payment method array | `products`; trusted admin write boundary | Source uses admin routes and session/profile role checks. No image upload call to Storage was found. |
| Shopping cart | Owner-scoped reads/inserts/quantity changes/deletes; cart rows join product fields; both context and server actions implement cart mutations | `cart`, `products` | Unique `(user_id, product_id)`, positive quantity, owner-only policies; checkout concurrency is handled by migration 16's cart serialization/captured-row deletion design. |
| Wishlist | Owner-scoped add/remove/list, joined to products | `wishlist`, `products` | Existing unique `(user_id, product_id)` contract is appropriate. |
| Checkout/order creation | Server action calls seven-argument `create_order_from_cart`; DB takes current user's cart/product values, computes total, persists order/items, deducts stock, consumes cart, and handles idempotency | `orders`, `order_items`, `cart`, `products`, checkout RPC | Migration 16 adds `checkout_idempotency_key`, subtotal/tax/shipping snapshots, and stock deduction/restoration markers. |
| Customer order history/details/invoice/success | Owner reads orders, items, product name and customer profile; invoice uses stored total for legacy rows and stored breakdown for newer rows | `orders`, `order_items`, `products`, `users`; invoice HTML generated in API | `order_items` currently does not store product-name snapshot; invoice reads the current product name if product still exists. Rebuild should preserve a historical display label. |
| Customer cancellation request | RPC `request_order_cancellation(order_id, reason)`; current source allows request from `pending` or `confirmed` | `orders`, cancellation RPC | Exact status graph and reason handling should be preserved and tested; do not broaden status transitions by schema default. |
| Admin order workflow | Admin reads/updates status, cancellation reason/restoration status, tracking number and order details; can delete only delivered/cancelled orders | `orders`, `order_items`, trusted admin API/RPC; stock restoration trigger | Admin route currently updates status directly; database should enforce authorized status transition and cancellation restock atomically. |
| Reviews | Public product review display; authenticated user can add one review per product and delete own review | `reviews`, `users`, `products`; optional `orders` relation | Source does not enforce purchase eligibility; do not introduce purchase-only review restrictions without approval. |
| In-app notifications | Owner reads, marks read/unread, deletes one/all; server/helper creates order/admin notifications; dashboard counts unread | `notifications`, `users` | Current SQL fields cover core message/type/read/link/category/priority/metadata, but notifications are inserted after order commit and may be lost if the process exits. |
| Notification preferences | Server actions read/insert/update preferences; source contract includes email/app/push event flags, frequency, newsletter, language | `notification_settings`, `users` | Retain every frontend field, with nullable values representing unset—not a user choice. Signup and the lazy-create action insert only `user_id`; source types currently assume non-null values and need a separate compatibility change. |
| Admin dashboard/analytics/customers | Counts users/products/orders, computes delivered revenue, recent orders, low stock and order-item top products; admin customer listing/details | `users`, `products`, `orders`, `order_items`, `notifications` | Role authorization should be enforced using database profile role and RLS/trusted server paths, not metadata alone. |
| Auth/security activity | Auth events insert email/type/JSON metadata/user-agent/IP; security helper inserts event/severity/details/IP/time into `audit_logs` | `auth_logs` and `public.audit_logs` | Preserve `public.audit_logs` table and the source API contract. Include nullable `source` as explicitly requested; current helper does not pass it. |
| Login/password history | Login and password change actions insert user/timestamp; settings reads latest entries | `login_history`, `password_history` | These tables are event timestamps, not password material and not tamper-proof if users can insert directly. Write via trusted backend only. |
| Saved payment methods | `/api/payment-methods` CRUDs `saved_payment_methods`; payload stores masked number, holder, brand/type, expiry, default/active. Settings page reads `payment_methods` with different aliases. | One canonical physical `payment_methods` table; API and settings will be adapted to it | Decision: store only `card_last_four`, holder/brand/expiry metadata; never PAN/CVV. No gateway token or settlement evidence is used. |
| Account cleanup cron | SQL `pg_cron` job and app `/api/cron/cleanup-unverified` both remove unverified Auth users after five minutes; cron check route does not actually inspect status | Cleanup disabled until retention approval; if re-enabled, exactly one external worker using Auth Admin API | Do not configure either legacy scheduler now. Never infer active schedule from SQL source. |
| Realtime updates | Supabase Realtime subscriptions to `orders` and `notifications` | Publication membership for those tables | SQL `04` drops/recreates `supabase_realtime`; new architecture must not reset unrelated publication membership. |
| Storage/images | Product fields store `image_url`/`image_urls`; no `supabase.storage` upload/download/signing call was found | No Storage bucket required by current source | Keep URLs as data. Add a bucket only after confirming image upload ownership, public/private visibility, and lifecycle. |
| Coupons/categories/shipping method catalog/user session rows | SQL defines these objects, but current app search found no live table calls for coupons, coupon usage, categories table, shipping methods table, or user_sessions | Exclude from initial app-required schema unless separately confirmed | Product categories and shipping are currently represented by text/constants. Keep as optional future modules, not presumed app dependencies. |

### Source fields that require contract reconciliation

- `users.email_confirmed_at` is selected by an auth helper but absent in both profile
  table definitions. Supabase Auth owns this value. Avoid a stale duplicate unless a
  deliberate synchronization contract is approved.
- `user_profile_entries` is used during checkout but has no SQL baseline and no source
  writer found.
- `saved_payment_methods` is used by API routes but absent from SQL. Meanwhile
  account settings uses `payment_methods` with `method_type`, `card_number`,
  `card_holder`, `card_brand`, `expiry_date`, `is_default`, `is_active`.
- Existing SQL `payment_methods` has `type`, `card_last_four`, `expiry_month`,
  `expiry_year`, `billing_address`, and `is_default`. It lacks the current names and
  several active flags/holder/brand fields.
- App preference contract is substantially wider than either `notification_settings`
  table.
- App's hand-written `lib/database-types.ts` is not a complete schema specification:
  it omits multiple queried tables/columns and contains RPC descriptions that must be
  checked against source/migrations before generating new types.

## 4. Recommended ERD

```mermaid
erDiagram
  AUTH_USERS ||--|| USERS : "id / profile"
  USERS ||--o{ USER_PROFILE_ENTRIES : "saves"
  USERS ||--o{ CART : "owns"
  PRODUCTS ||--o{ CART : "selected"
  USERS ||--o{ WISHLIST : "owns"
  PRODUCTS ||--o{ WISHLIST : "saved"
  USERS ||--o{ REVIEWS : "authors"
  PRODUCTS ||--o{ REVIEWS : "receives"
  USERS ||--o{ ORDERS : "places; nullable for retention"
  ORDERS ||--|{ ORDER_ITEMS : "contains"
  PRODUCTS o|--o{ ORDER_ITEMS : "current product; nullable"
  USERS ||--o{ NOTIFICATIONS : "receives"
  USERS ||--|| NOTIFICATION_SETTINGS : "configures"
  USERS ||--o{ PAYMENT_METHODS : "owns"
  USERS ||--o{ LOGIN_HISTORY : "events"
  USERS ||--o{ PASSWORD_HISTORY : "events"
  USERS o|--o{ ADMIN_AUDIT_LOG : "admin actor"
  USERS o|--o{ VERIFICATION_LOGS : "subject"
```

`AUTH_USERS` is a Supabase-managed relation, not an object to recreate. Internal
functions live in an unexposed `private` schema; only explicitly granted RPC functions
are callable through PostgREST.

## 5. Proposed tables and columns

Types below are logical design targets, not executable SQL. Use `uuid` identifiers,
`timestamptz` audit times, USD monetary values at cent precision, and non-null
constraints only where the current data contract proves them.

| Table | Proposed columns and constraints |
|---|---|
| `users` | `id uuid PK/FK auth.users(id) ON DELETE CASCADE`; `name text`; `email text UNIQUE` (Auth remains identity source); `phone text`; `address text`; structured `country, province, city, district, subdistrict, postal_code, street text`; `avatar_url text`; `role text NOT NULL DEFAULT 'customer' CHECK role IN ('customer','admin')`; `created_at, updated_at timestamptz`. Do not trust metadata for role. Do not copy `email_confirmed_at` unless synchronization is explicitly designed. |
| `products` | `id uuid PK`; `name text NOT NULL`; `slug text UNIQUE NOT NULL`; `description, brand, category text`; `price numeric NOT NULL CHECK >= 0`; `discount_price numeric NULL CHECK >= 0` (must not be below price to apply; whether invalid values are rejected or ignored needs confirmation); `stock integer NOT NULL CHECK >= 0`; `image_url text`; `image_urls text[]`; `tags text[]`; `tax_rate numeric CHECK 0..100`; `payment_methods text[]` constrained to current `card/cod`; `is_active boolean`; timestamps. Product-level tax/payment-method behavior needs confirmation because checkout does not currently enforce it. |
| `orders` | `id uuid PK`; `user_id uuid NULL FK users ON DELETE SET NULL`; `order_number text UNIQUE`; `currency char(3) NOT NULL DEFAULT 'USD'`; `total_price numeric NOT NULL CHECK >= 0` at cent precision; migration-16 breakdown `subtotal, tax_rate, tax_amount, shipping_amount numeric NULL` (new rows populated by trusted checkout; legacy rows remain null); `payment_method text CHECK card/cod`; `shipping_method text CHECK standard/express`; `carrier text CHECK dhl/jne/jnt/fedex`; `shipping_address text`; `status text CHECK pending/processing/confirmed/preparing/shipped/delivered/cancelled/canceled_request`; `tracking_number text`; `cancel_reason text`; `notes text`; `processed_at, invoice_url`; `checkout_idempotency_key uuid NULL`; `stock_deducted_at, stock_restored_at timestamptz NULL`; timestamps. No `paid` claim or payment status until settlement authority is decided. |
| `order_items` | `id uuid PK`; `order_id uuid NOT NULL FK orders ON DELETE CASCADE`; `product_id uuid NULL FK products ON DELETE SET NULL`; `product_name_snapshot text NOT NULL` recommended for historical invoice/display; `quantity integer NOT NULL CHECK > 0`; `price numeric NOT NULL CHECK >= 0` at cent precision (unit price snapshot); `created_at timestamptz`. |
| `cart` | `id uuid PK`; `user_id uuid NOT NULL FK users ON DELETE CASCADE`; `product_id uuid NOT NULL FK products ON DELETE CASCADE`; `quantity integer NOT NULL CHECK > 0`; timestamps; `UNIQUE(user_id, product_id)`. If max quantity is required, product/business owner must define it. |
| `wishlist` | `id uuid PK`; `user_id uuid NOT NULL FK users ON DELETE CASCADE`; `product_id uuid NOT NULL FK products ON DELETE CASCADE`; `created_at`; `UNIQUE(user_id, product_id)`. |
| `reviews` | `id uuid PK`; `user_id uuid NOT NULL FK users ON DELETE CASCADE`; `product_id uuid NOT NULL FK products ON DELETE CASCADE`; `order_id uuid NULL FK orders ON DELETE SET NULL`; `rating integer CHECK 1..5`; `comment text`; timestamps; `UNIQUE(user_id, product_id)` matching current source. Purchase eligibility is not evidenced. |
| `user_profile_entries` | `id uuid PK`; `user_id uuid NOT NULL FK users ON DELETE CASCADE`; `entry_type text CHECK phone/address/name`; `entry_value text NOT NULL`; `label text NULL`; `is_primary boolean NOT NULL DEFAULT false`; timestamps. Add unique-primary semantics per `(user_id, entry_type)` only after confirming UI allows exactly one primary of each type. |
| `payment_methods` (canonical) | `id uuid PK`; `user_id uuid NOT NULL FK users ON DELETE CASCADE`; `method_type text NOT NULL`; `card_last_four text NULL` (exactly four digits, not full/masked PAN); `card_holder_name text NULL`; `card_type text NULL`; `expiry_month/year integer NULL` with range checks; `is_default, is_active boolean`; timestamps. Never store full PAN/CVV. No provider token is included until a gateway is selected. Adapt both `/api/payment-methods` and settings to this single physical table; map existing UI aliases at the application/API boundary. Consider a partial unique index allowing at most one default per user. |
| `notifications` | `id uuid PK`; `user_id uuid NOT NULL FK users ON DELETE CASCADE`; `title text NULL`; `message text NOT NULL`; `link text NULL`; `category, priority, type text`; `metadata jsonb NULL`; `read_status boolean DEFAULT false`; `read_at timestamptz NULL`; `created_at`. |
| `notification_settings` | `id uuid PK`; `user_id uuid UNIQUE NOT NULL FK users ON DELETE CASCADE`; nullable, default-free preference columns: email flags `email_new_order`, `email_order_confirmed`, `email_order_preparing`, `email_order_shipped`, `email_order_delivered`, `email_product_update`, `email_low_stock`, `email_promotional`; app flags `app_new_order`, `app_order_confirmed`, `app_order_preparing`, `app_order_shipped`, `app_order_delivered`, `app_product_update`, `app_low_stock`, `app_promotional`; `push_orders`, `push_promotions`, `newsletter_subscribed` (`boolean NULL`); `email_frequency` (`immediate/daily/weekly/never` or NULL); `communication_language text NULL`; timestamps. NULL means unset/unknown, not opted-in or opted-out. Omitted preference columns remain NULL. Technical `id`/timestamp generation is not a preference default. |
| `login_history` | `id uuid PK`; `user_id uuid NOT NULL FK users ON DELETE CASCADE`; `created_at`. Insert only from trusted auth server code. |
| `password_history` | `id uuid PK`; `user_id uuid NOT NULL FK users ON DELETE CASCADE`; `created_at`. Store no password, hash, or secret in this feature. Insert only after successful Auth password update. |
| `auth_logs` | `id uuid PK`; optional `user_id uuid NULL FK users ON DELETE SET NULL`; `email text NULL` only if justified; `activity_type text NOT NULL`; `metadata jsonb NOT NULL DEFAULT {}` with field allowlist; `user_agent/ip_address` only if necessary; `created_at`. Restrict access and set retention. |
| `verification_logs` | `id uuid PK`; optional user reference; event/status; minimal metadata and timestamp. Avoid duplicating emails/IP/user-agent unless compliance/operations approves retention and access. |
| `admin_audit_log` | `id uuid PK`; `admin_id uuid NULL FK users ON DELETE SET NULL`; action/target resource/target user, old/new JSON snapshots with sensitive-field redaction, timestamp. Append-only for trusted admin provisioning/actions. |
| `audit_logs` (public source contract) | `id uuid PK`; `event_type text NOT NULL`; `severity text CHECK low/medium/high`; `details jsonb`; `ip_address text NULL`; `source text NULL`; `created_at timestamptz`. Match the current helper's insert fields and retain `source` for the requested contract. Do not rename to `security_audit_events`. If an internal table is later introduced, `public.audit_logs` must remain a compatible insertable view/adapter and every API/type/RLS/caller change must be coordinated. |

### Deferred tables from legacy SQL

`categories`, `coupons`, `coupon_usage`, `shipping_methods`, and `user_sessions` are
defined in old SQL but were not referenced by current Supabase table calls found in
the app. Do not add them to the initial minimum schema solely because the old files
contain them. Reintroduce each only if an owner confirms a future feature, its API
contract, and access rules. In particular:

- Current product category is a text value and product filters operate on that value.
- Current shipping options/rates are code constants; no shipping-method table is read.
- No coupon application UI/RPC was found; do not activate coupon accounting without
  defining checkout validation/atomic use semantics.
- Supabase manages application sessions; `user_sessions` has no source caller and
  would store a session token column in the legacy design.

## 6. Relationships, constraints, and indexes

### Relationships

- Auth identity to profile: one-to-one `users.id -> auth.users.id`.
- User-owned rows: cart, wishlist, reviews, profile entries, notifications,
  notification settings, payment methods, login/password history.
- Order: nullable user reference for preserving order records when a profile is
  deleted; mandatory order-to-items; optional product reference on historical item.
- Avoid cascade deletion from product to order item; retain item snapshot even if a
  product is archived/deleted.
- User deletion must follow an approved privacy/retention policy. The current SQL
  uses `ON DELETE SET NULL` for orders and cascade for several other user-owned rows;
  that behavior needs an explicit retention decision for invoices/audit events.

### Constraints / indexes

- Keep unique product slug, order number, one cart row per user/product, one wishlist
  row per user/product, one review per user/product, one preference row per user, and
  one checkout idempotency key per user (partial unique index for non-null keys).
- Positive stock/quantity and nonnegative product/unit/order amounts. Do not make a
  historic invoice's total depend on the current catalog.
- Add indexes for actual query joins/filters: product slug/active/category; cart
  `(user_id, product_id)` unique; wishlist/reviews user/product; orders by
  `(user_id, created_at DESC)` and status/created for admin queues; order items by
  `order_id`; notifications by `(user_id, created_at DESC)` and unread state; logs by
  actor/time and retention timestamp where needed.
- Avoid duplicate indexes that merely repeat unique constraints or a leading prefix
  of an existing index. Confirm workload before adding indexes beyond these query
  patterns.
- Use USD and cent precision as confirmed. Avoid binary floating-point for authoritative
  server/database totals; retain the confirmed 8% tax calculation and round to cents.

## 7. RLS and grants design

All user-accessible public tables should have RLS enabled and grants restricted to
operations actually used. RLS is not a substitute for safe column-level write
boundaries.

| Table group | Intended access |
|---|---|
| `products` | `anon`/authenticated SELECT of active catalog columns; only verified admin server path manages product data. Stock changes only through checkout/cancellation functions or trusted admin inventory operation. |
| `users` | Authenticated user reads own profile and updates only ordinary profile fields; role, identity, and admin-controlled fields cannot be self-updated. Admin read/write through trusted admin path. New profile role always customer. |
| `cart`, `wishlist`, `user_profile_entries` | Authenticated owner CRUD, with row ownership checks and validation. Checkout serializes cart mutations and consumes exactly the ordered rows. |
| `orders` | Customer SELECT own only. Customer cannot directly INSERT/UPDATE/DELETE; checkout and cancellation use narrow RPCs. Admin reads and updates only allowed transitions through trusted path. Historical order delete should be a separately audited action; current admin behavior permits deletion only for delivered/cancelled. |
| `order_items` | Customer SELECT where parent order belongs to them. Customer cannot create/change items. Checkout RPC is sole customer-facing writer. Admin read/manage through authorized path. |
| `reviews` | Public SELECT if current public review display remains. Authenticated users create/delete own rows; admin moderation only if approved. Do not imply purchase verification from optional `order_id`. |
| `notifications` | Owner SELECT, update read-state fields, and delete own rows. Creation should be trusted backend/RPC/outbox; avoid unrestricted customer-crafted messages or categories. Adapt the current order action that inserts an owner notification. |
| `notification_settings` | Owner SELECT, INSERT own sparse row (`user_id = auth.uid()`), and update only preference fields. Signup may create a row with `user_id` only; preference fields remain NULL until explicitly set. Do not coerce NULL to a user-selected value or allow cross-user writes. |
| Payment methods | Owner SELECT and only the limited update/delete operations supported by UI; trusted server validates new provider reference and card metadata. Never expose full card data. |
| Auth/security/admin/verification/login/password logs | No customer writes or cross-user reads. Trusted server functions append; admin access only where necessary. Service role used server-side only. Preserve `public.audit_logs` insert shape, but route writes through a trusted server client/RPC rather than an unrestricted customer INSERT policy. |
| Internal functions | Keep `private` schema unavailable to `anon`/authenticated unless an audited RPC contract requires it. Revoke default `PUBLIC` EXECUTE. Grant exact RPC execution to `authenticated` or service role as appropriate. |

Admin predicates should use the authoritative profile role and fail closed. Keep
application role checks in routes/layout but also enforce relevant operations at the
database boundary. Role promotion is a separate trusted operation; signup metadata
never controls it.

## 8. Functions, RPCs, and triggers

### Required narrow RPCs

1. **`create_order_from_cart`** — retain seven-argument contract only after checking
   the generated type and all callers. Derive actor from `auth.uid()`, lock/serialize
   cart and product rows, validate active products and stock, compute server total,
   snapshot item values, insert order/items, deduct stock, consume only captured cart
   rows, and commit atomically. Unique per-user idempotency key returns the existing
   order on retry. Do not accept client price/total/quantity as authority.
2. **`request_order_cancellation`** — owner only; preserve current allowed source
   statuses (`pending`, `confirmed`) until business owner approves a change.
3. **Admin order transition** — recommended narrow RPC or equivalent DB-enforced
   transition boundary. Preserve the existing admin UI behavior, but reject invalid
   status jumps and ensure `canceled_request -> cancelled` restores only stock marked
   as deducted, once. Rejecting a cancellation must not restore stock.
4. **Admin provisioning** — trusted server/service path only. Never callable by
   `anon`/authenticated and never use signup metadata. Avoid executing seed role
   promotion scripts against shared environments.

Every `SECURITY DEFINER` routine should be owned by the designated trusted database
role after explicit staging review, set a fixed safe `search_path` such as
`pg_catalog, pg_temp`, schema-qualify application objects, validate caller/arguments,
and have explicit minimal EXECUTE ACLs. Do not assign owners or grants speculatively.

### Triggers

- Auth insert trigger creates profile with literal role `customer`; use metadata only
  for allowed display data. Preserve existing profile role on conflict; do not
  mass-update existing roles. Prefer failing signup transaction on profile failure
  rather than silently swallowing trigger exceptions.
- `updated_at` triggers only on tables that require them.
- Cancellation stock restoration trigger or equivalent serialized RPC, with explicit
  stock-deducted/restored markers and idempotent transition semantics.
- Do not recreate broad dynamic triggers or replace unrelated existing trigger state.

## 9. Extensions, cron, storage, notifications, and seed data

### Extensions and schemas

- Keep Supabase-managed `auth` and `storage` schemas platform-owned.
- Use a private, non-API-exposed schema for internal helpers.
- Prefer built-in `gen_random_uuid()` on supported PostgreSQL versions instead of
  requiring `uuid-ossp` solely for UUID generation. Verify target version before
  choosing extensions.
- `pg_cron` is optional, not a prerequisite for the commerce schema. Enable only if a
  single approved database job is selected and staging proves it is supported.
- No code evidence requires additional extensions such as PostGIS or vector search.

### Cron and cleanup

The repository contains both a `pg_cron` function/job and a Next.js route that delete
unverified users after five minutes. Neither source proves an active deployment
schedule. Do not recreate both. Prefer one explicitly owned scheduled worker using
the supported Supabase Auth Admin API for Auth user deletion; do not directly delete
from platform-managed Auth tables from an ad hoc database job without platform-owner
approval. Make it idempotent, auditable, bounded, and protected by a secret/identity
mechanism; do not expose removed-user PII in response data or logs. Cleanup age and
exceptions require product/security confirmation.

The `/api/cron/check` route attempts an RPC that is not defined and returns manual
instructions rather than verified status; it is not a database cron monitor.

### Storage

No Supabase Storage upload/download/signing/bucket call was found. Keep image URL
columns only for the current implementation. If uploads are later approved, specify
bucket name, public/private read model, admin-only write policy, MIME/size limits,
object naming, deletion/retention, and CDN behavior before creating bucket policies.

### Notifications and outbox

Current notifications are written after checkout commit, and email helper provider
delivery is not proven (the helper has a stubbed/commented provider path). A process
failure after commit can lose notification/email work; retry intentionally does not
repeat side effects. A transactional outbox is recommended if durable delivery is a
requirement, with unique event keys, attempt counts, retry/backoff, redacted payload,
and a worker. This is a future reliability decision, not a current business rule.

### Seed data

Keep sample product/account seed separate from schema setup and strictly development
only. Never create a default admin credential or run test-account role updates against
shared staging. Create/promote admins through a reviewed trusted provisioning path
and record an audit event.

## 10. Reconciliation of legacy SQL and identified gaps

| Legacy source/object | Finding | Design disposition |
|---|---|---|
| `script/sql/01–08` | Core schema, functions, grants/RLS, cleanup, seeds/admin setup. README does not fully document later version history. | Historical input only. Extract requirements, do not copy wholesale. |
| `script/sql/09–15` | Shipping/address/product images/discount/login/password/order-notes updates; some alter/backfill existing values. `11.2_update.sql` duplicates image/discount additions. | Preserve source feature needs in one baseline; do not replay redundant/data-mutating scripts during rebuild. |
| `script/sql2/01–07` | Separate consolidated schema; folds address/product image/discount/order notes/login/password history into core. `07` combines admin and test seeding. | Do not merge with `script/sql/`. Retain as lineage evidence; retire only after owner approves canonical lineage. |
| Migration 16 | Adds atomic checkout/idempotency/cart locking/row-specific cart deletion/stock restoration/RLS; hardens order writes and guards six-argument RPC. Supports SQL1 only and was not applied. | Use behaviors as design requirements, but revalidate implementation against final schema and status workflow. No automatic migration or staging compatibility claim. |
| `users` role | SQL1/SQL2 signup trigger source now inserts literal customer and leaves existing role unchanged on conflict. Admin provisioning is service-role source. | Preserve; prevent public direct role mutation and metadata-derived admin role. Active DB is unknown. |
| Orders and items RLS | Legacy owner `FOR ALL` policies and broad grants permit owner writes beyond required checkout. | Replace with read-own plus narrow RPC writes; admin-only controlled workflow. |
| `payment_methods` vs `saved_payment_methods` | SQL definition and account settings/API contracts differ. | One canonical physical `public.payment_methods`, metadata-only; adapt API and settings to it. Do not store PAN/CVV or a provider token without a selected gateway. |
| `user_profile_entries` | Checkout reads but both SQL paths omit it; no writer located. | Include provisionally as table contract, pending owner/CRUD confirmation. |
| `audit_logs` | Helper writes it, but SQL has `admin_audit_log` and `auth_logs`, not this table. | Add physical `public.audit_logs` with current source insert fields and nullable `source`; keep it distinct from admin/auth logs. Restrict writes to a trusted server path. |
| Notification preferences | SQL has only small legacy set; source expects many flags/frequency/language. | Use all frontend fields as nullable with no defaults; `NULL` records unset/unknown. Signup can insert only `user_id`. Source type/API/UI compatibility is a separate required change before consumers rely on preference values. |
| Categories/coupons/shipping_methods/user_sessions | Defined by SQL but not referenced by source table calls. | Defer unless business owner confirms; do not treat as current runtime dependencies. |
| `decrement_stock` RPC | Helper calls it; no SQL definition or active caller was found in the repository search. Checkout uses the atomic checkout RPC. | Do not create a second stock deduction path. Remove/retain helper only after call graph and product decision in implementation phase. |
| Realtime publication | Legacy function SQL drops/recreates `supabase_realtime` and adds selected tables. | New setup must add only intended publication membership without deleting unrelated membership. |
| Cron cleanup | Duplicate SQL and HTTP cleanup approaches, both with five-minute threshold. | Keep cleanup disabled until retention age is approved; if later enabled, select one external Auth Admin API worker, not both legacy schedulers. |

## 11. Decisions recorded and remaining confirmation

| Topic | Decision | Design consequence / remaining point |
|---|---|---|
| Payment methods | One canonical physical `public.payment_methods`; metadata only, no PAN/CVV or provider token. | Adapt account settings and `/api/payment-methods` to the same table and map existing aliases. Current source stores a masked display value; canonical storage keeps only last four digits. Gateway/settlement remains unimplemented and **Needs Validation**. |
| Tax | Flat 8% as current checkout/RPC. | Compute on the selected checkout subtotal and round tax/total to USD cents. Do not apply state helper or `products.tax_rate` unless a future decision changes the rule. |
| Shipping | Current checkout/RPC contract: standard `$10.99`, express `$24.99`, free when subtotal `>= $100`; no overnight. | Keep exactly these two methods in checkout contract. Treat helper's overnight/state variants as non-authoritative legacy alternatives. |
| Notification schema | Full frontend-declared preference contract. | Include all eight email flags, eight app flags, two push flags, `email_frequency`, `newsletter_subscribed`, and `communication_language`. |
| Notification unset-state | Do not set automatic boolean or text defaults. | Model all 21 preference values as nullable; omitted fields on signup/lazy row creation remain NULL. NULL is not a user choice and must be surfaced as unset rather than converted to false, true, a frequency, or a language. |
| Profile entries | Dedicated `user_profile_entries` table. | Preserve checkout's current read contract. The source has no writer/CRUD found; a compatible write workflow must be designed before claiming saved-entry management is complete. |
| Admin security | Signup role is always customer; admin provisioning only through a trusted service-role/operator process. | Never derive role from user metadata; no customer role updates; preserve existing admins during rebuild/forward changes. |
| Unverified-account cleanup | Disabled until retention age is approved. | Do not create/enable pg_cron or external cleanup schedule now. If later approved, use exactly one external worker through Supabase Auth Admin API; no direct ad hoc `auth.users` deletion. |
| Currency | USD with two decimal places. | Store and compute monetary values at cent precision; order snapshots remain in USD. |
| Audit log contract | Preserve `public.audit_logs`, including `source`; do not rename the source contract. | Current helper inserts `event_type`, `severity`, `details`, `ip_address`, `created_at`; `source` is included nullable because current repository caller does not supply it. Use a physical table by default. If an internal event store is introduced, `public.audit_logs` must remain insert-compatible through a view/adapter and coordinated API/type/RLS changes. |

### Notification NULL semantics and compatibility

- Retain all 21 frontend preference values: 18 event-channel flags (`email_*`,
  `app_*`, `push_orders`, `push_promotions`), `newsletter_subscribed`,
  `email_frequency`, and `communication_language`. Every preference column is
  nullable and has no automatic boolean or text default.
- `NULL` means **unset/unknown** only. It is not consent, refusal, or a preference
  chosen by the user. Do not normalize it to `false`, `true`, a frequency, or a
  language when reading or rendering it.
- The signup path in `app/actions/auth-actions.ts` and the lazy-create path in
  `app/actions/notification-preferences.ts` both insert only `user_id`. With nullable
  preference columns, those sparse inserts create a row with unset preferences; no
  preference payload is required for account creation. Database-generated `id` and
  timestamps are technical row metadata, not preference defaults. The signup path
  currently logs a notification-settings insert error without failing account creation;
  the preference action can create the row later. Permit owner-only sparse insertion
  for that lazy-create path, or move creation to a trusted server path.
- Current `NotificationPreferences` types declare flags and text settings
  non-nullable, and the server action casts returned rows to that type. The current
  `notification_settings` entry in `lib/database-types.ts` omits preference columns.
  These declarations do not safely represent the nullable schema.
- Separate source change required before UI/API consumers rely on preference values:
  make response/database types nullable; preserve NULL in reads; represent unset
  explicitly in UI (not as a visually indistinguishable off/on choice); and define
  update semantics where omitted fields mean unchanged and explicit NULL means unset.
  Validate the frequency enum and reject unsupported update keys. Ensure update handles
  a missing row (the current update-only action returns a database error) and does not
  turn an omitted field into NULL. A repository search found no UI consumer of these
  preference actions yet.
- No preference-aware email/push dispatch consumer was found. Before adding one, its
  behavior for NULL must be explicitly decided; do not infer a delivery choice from
  unset storage. This is a separate policy blocker, not a reason to invent schema
  defaults.

### Remaining decisions for a complete executable design

- Notification defaults are no longer a design blocker: the agreed schema model is
  nullable and default-free, and sparse signup insertion is compatible. Safe
  application use remains blocked on the separate type/API/UI work above; notification
  dispatch remains blocked on an explicit NULL-handling policy if that feature is
  introduced.
- Confirm what trusted service/operator workflow performs role provisioning in the target
  environment; the access boundary is decided, but project-specific operator identity
  and deployment path are not present in the repository.
- Confirm order-status transition graph and whether `confirmed` has any payment meaning.
  Until verified settlement exists, `card` is only a selected method; no status or
  stored field may imply successful settlement.
- Confirm discount edge behavior, product-level `tax_rate`/`payment_methods` behavior,
  order-address snapshot format, and whether multiple primary profile entries are
  allowed. The selected checkout tax/shipping values above are not reopened by these
  questions.
- Confirm retention/access rules for security/auth/admin logs and decide whether
  currently SQL-only categories/coupons/shipping tables are future scope.
- For audit logs, current source has no `source` write, so it remains nullable unless
  a coordinated caller change later defines values. If an internal implementation
  detail uses a different table, preserve `public.audit_logs` as an insertable
  compatibility API; do not silently rename table or columns.

## 12. Migration architecture proposal

No migration files or runner configuration are created by this phase. For the future
rebuild:

1. Choose one canonical lineage after review; do not combine `script/sql/` and
   `script/sql2/` by execution order.
2. Prefer a versioned Supabase migration chain (for example
   `supabase/migrations/<timestamp>_...sql`) with a documented CLI/CI runner, checksums,
   and a migration ledger. This is a recommendation; the project currently has no
   configured Supabase CLI migration path.
3. Keep baseline schema and forward-only changes deterministic. Split schema,
   role-security, data/seed, and optional cron/storage setup into separately reviewed
   migrations. Do not include production admin credentials or test seed updates in a
   general migration.
4. Make migrations transactional where supported; test forced-failure rollback using
   the exact runner on disposable PostgreSQL/Supabase staging. Avoid destructive
   down-migrations for order/stock/idempotency data; prepare reviewed forward recovery.
5. Generate database types from the canonical schema after migrations. Replace the
   handwritten partial type only in a later approved implementation task.
6. Establish clean-install and upgrade CI using disposable databases. Compare object
   inventory, grants, RLS policies, function owner/config/ACL, triggers, and migration
   checksums.
7. Deployment order: resolve decisions → apply schema/RLS/RPC to staging → run DB
   regression matrix → deploy compatible application → verify reads/writes/Realtime →
   promote to production only after explicit approval and backup.
8. Do not run current admin/test seed files or existing cron setup scripts as part of
   a database rebuild without rewriting/reviewing them under a separately approved
   implementation phase.

## 13. Testing plan

### Schema and migration

- Fresh database baseline with supported Supabase Auth roles/extensions.
- Apply all versioned migrations through the real runner; verify exact version/checksum
  ledger and idempotency policy (normally migration runner applies once; do not rely on
  replaying arbitrary DDL).
- Force a controlled failure in a disposable copy and verify full rollback.
- Confirm generated types and app query contracts for every table/column/RPC.
- Verify no legacy lineage objects/policies are accidentally included.

### Auth, roles, RLS, and grants

- Signup with attacker-controlled `user_metadata.role = admin`; resulting profile
  remains customer.
- Existing admins remain admins across signup/profile conflict and all forward
  migrations; ordinary authenticated user cannot change `users.role`.
- Only trusted provisioning path may grant/revoke admin; audit actor and target.
- As anon, customer A, customer B, admin, and service role, test every table's SELECT,
  INSERT, UPDATE, DELETE and required RPC privileges; verify cross-user isolation.
- Verify safe search paths and exact owners/ACLs for all `SECURITY DEFINER` functions.

### Catalog and commerce

- Public catalog listing/search/filter/product details and admin create/update/archive.
- Product image URL and image URL array behavior; no bucket required unless decided.
- Cart/wishlist uniqueness, ownership, quantity validation, remove/clear semantics.
- Checkout authoritative unit price/discount, cart ownership, active product, quantity,
  stock, exact tax/shipping policy and rounding after decisions are approved.
- Two simultaneous checkouts, concurrent cart insert/update/delete/clear, rollback,
  idempotency retry after commit, and no oversell/cart loss.
- Card selection creates no settlement assertion; only approved settlement evidence
  can mark any future payment state settled.
- Cancellation request only from allowed states; admin approve/restock exactly once;
  reject/no-restock; legacy/unmarked order no inferred restock.
- Old and new invoices preserve recorded order total; item names/prices are historical
  snapshots and XSS payloads remain escaped.
- Admin transition/delete permissions preserve current workflow and reject invalid
  state changes.

### Profile, payments, logs, notifications, and background work

- Profile entries CRUD/primary uniqueness once confirmed.
- Payment-method API and settings share one schema; full PAN/CVV is absent from DB,
  logs, API responses, and errors.
- Notification fields and NULL semantics; owner read-state/delete
  and restricted creation; signup/lazy sparse insert; NULL round-trip; unset UI state;
  partial update vs explicit NULL; missing-row and concurrent lazy-create handling.
- Auth/security/admin event redaction, append-only enforcement, retention/purge policy.
- Login/password history writes occur only after corresponding Auth operation.
- Outbox retry/dedupe if adopted; simulate process failure after checkout commit.
- Exactly one cleanup scheduler, authorized trigger only, retention threshold tests,
  Auth Admin API behavior, idempotency, and no PII in public response.
- Realtime subscriptions for orders/notifications without resetting unrelated
  publication membership.

## 14. Decision and next step

**Phase 1 design is updated with the decisions recorded in section 11; no
implementation is authorized or performed.** Notification preference columns are
nullable and default-free, so choosing defaults no longer blocks the schema design.
The separate source type/API/UI compatibility work and any future dispatch policy
remain blockers for safe use. Remaining technical/business questions are listed above.
Staging/runtime state must be separately validated; repository SQL alone is not proof
of active database compatibility.

**Awaiting explicit approval of the final design before any SQL generation or Phase 2
implementation.**
