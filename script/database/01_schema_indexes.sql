-- Hikaru Bouken – DATABASE BASELINE
-- Contains extensions, schemas, all core tables/columns, and indexes.
-- Derived from supabase/migrations/ (foundation + core_tables + account_support_tables).
-- This file is the canonical rebuild baseline; do not run against a live database.

-- =====================================================
-- SCHEMA_INDEXES
-- =====================================================
-- =====================================================
-- EXTENSIONS
-- =====================================================

create extension if not exists "uuid-ossp";   -- UUID generation (legacy compat)
create extension if not exists "pgcrypto";    -- Password hashing, gen_random_bytes

-- =====================================================
-- SCHEMAS
-- =====================================================

-- private  : Internal helper functions (not exposed via PostgREST)
-- private_admin : Reserved for future privileged admin-only functions
create schema if not exists private;
create schema if not exists private_admin;

-- Restrict private schemas.
revoke all on schema private from public, anon, authenticated, service_role;
revoke all on schema private_admin from public, anon, authenticated, service_role;

-- Required by authenticated RLS policies using private.is_admin_safe().
grant usage on schema private to authenticated, service_role;

-- Reserved for future privileged admin-only functions.
grant usage on schema private_admin to service_role;

-- =====================================================
-- TABLES_CORE
-- =====================================================
-- =====================================================
-- USERS
-- =====================================================

create table if not exists public.users (
  id          uuid        primary key references auth.users(id) on delete cascade,
  name        text,
  email       text        not null unique,
  phone       text,
  address     text,
  country     text,
  province    text,
  city        text,
  district    text,
  subdistrict text,
  postal_code text,
  street      text,
  avatar_url  text,
  role        text        not null default 'customer'
                          check (role in ('customer', 'admin')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

COMMENT ON COLUMN public.users.country     IS 'Country name (e.g., Indonesia, Japan, United States)';
COMMENT ON COLUMN public.users.province    IS 'Province, state, or prefecture name';
COMMENT ON COLUMN public.users.city        IS 'City or municipality name';
COMMENT ON COLUMN public.users.district    IS 'District, ward, or county name';
COMMENT ON COLUMN public.users.subdistrict IS 'Subdistrict, block, or village name';
COMMENT ON COLUMN public.users.postal_code IS 'Postal or ZIP code (5 digits for Indonesia)';
COMMENT ON COLUMN public.users.street      IS 'Street address including building number, apartment, etc.';

-- =====================================================
-- PRODUCTS
-- =====================================================

create table if not exists public.products (
  id              uuid           primary key default gen_random_uuid(),
  name            text           not null,
  slug            text           not null unique,
  description     text,
  brand           text,
  category        text,
  price           numeric(12, 2) not null check (price >= 0),
  discount_price  numeric(12, 2) check (discount_price is null or discount_price >= 0),
  stock           integer        not null default 0 check (stock >= 0),
  image_url       text,
  image_urls      text[],
  tags            text[],
  tax_rate        numeric(5, 2)  check (tax_rate is null or tax_rate between 0 and 100),
  payment_methods text[],
  is_active       boolean        not null default true,
  created_at      timestamptz    not null default now(),
  updated_at      timestamptz    not null default now()
);

-- Note: image_url kept for backward compatibility; new code should use image_urls

-- =====================================================
-- ORDERS
-- =====================================================

create table if not exists public.orders (
  id                       uuid           primary key default gen_random_uuid(),
  user_id                  uuid           references public.users(id) on delete set null,
  order_number             text           not null unique,
  currency                 char(3)        not null default 'USD' check (currency = 'USD'),
  total_price              numeric(12, 2) not null check (total_price >= 0),
  subtotal                 numeric(12, 2) check (subtotal is null or subtotal >= 0),
  tax_rate                 numeric(5, 2)  check (tax_rate is null or tax_rate between 0 and 100),
  tax_amount               numeric(12, 2) check (tax_amount is null or tax_amount >= 0),
  shipping_amount          numeric(12, 2) check (shipping_amount is null or shipping_amount >= 0),
  payment_method           text           not null check (payment_method in ('card', 'cod')),
  shipping_method          text           not null check (shipping_method in ('standard', 'express')),
  carrier                  text           not null,
  shipping_address         text           not null,
  status                   text           not null default 'pending'
                                          check (status in (
                                            'pending','processing','confirmed',
                                            'preparing','shipped','delivered',
                                            'cancelled','canceled_request'
                                          )),
  tracking_number          text,
  cancel_reason            text,
  notes                    text           check (notes is null or length(notes) <= 500),
  processed_at             timestamptz,
  invoice_url              text,
  checkout_idempotency_key uuid,
  stock_deducted_at        timestamptz,
  stock_restored_at        timestamptz,
  created_at               timestamptz    not null default now(),
  updated_at               timestamptz    not null default now(),
  constraint orders_carrier_for_shipping_method check (
    (shipping_method = 'standard' and carrier in ('dhl', 'jne', 'jnt'))
    or
    (shipping_method = 'express' and carrier in ('dhl', 'fedex'))
  )
);

COMMENT ON COLUMN public.orders.notes IS 'Customer notes or special instructions for the order';

create unique index if not exists orders_user_checkout_idempotency_key
  on public.orders (user_id, checkout_idempotency_key)
  where checkout_idempotency_key is not null;

-- =====================================================
-- ORDER ITEMS
-- =====================================================

create table if not exists public.order_items (
  id                    uuid           primary key default gen_random_uuid(),
  order_id              uuid           not null references public.orders(id) on delete cascade,
  product_id            uuid           references public.products(id) on delete set null,
  product_name_snapshot text           not null,
  quantity              integer        not null check (quantity > 0),
  price                 numeric(12, 2) not null check (price >= 0),
  created_at            timestamptz    not null default now()
);

-- =====================================================
-- CART
-- =====================================================

create table if not exists public.cart (
  id          uuid        primary key default gen_random_uuid(),
  user_id     uuid        not null references public.users(id) on delete cascade,
  product_id  uuid        not null references public.products(id) on delete cascade,
  quantity    integer     not null check (quantity > 0),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint cart_user_product_key unique (user_id, product_id)
);

-- =====================================================
-- WISHLIST
-- =====================================================

create table if not exists public.wishlist (
  id          uuid        primary key default gen_random_uuid(),
  user_id     uuid        not null references public.users(id) on delete cascade,
  product_id  uuid        not null references public.products(id) on delete cascade,
  created_at  timestamptz not null default now(),
  constraint wishlist_user_product_key unique (user_id, product_id)
);

-- =====================================================
-- USER PROFILE ENTRIES
-- =====================================================

create table if not exists public.user_profile_entries (
  id          uuid        primary key default gen_random_uuid(),
  user_id     uuid        not null references public.users(id) on delete cascade,
  entry_type  text        not null check (entry_type in ('name', 'phone', 'address')),
  entry_value text        not null,
  label       text,
  is_primary  boolean     not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- =====================================================
-- REVIEWS
-- =====================================================

-- =====================================================
-- PRIVATE PENDING PHONE-CHANGE RESERVATIONS
-- =====================================================
create table if not exists private.phone_change_reservations (
  user_id uuid primary key references auth.users(id) on delete cascade,
  phone_number text not null unique
    check (phone_number ~ '^\\+?[1-9][0-9]{6,14}
  id          uuid        primary key default gen_random_uuid(),
  user_id     uuid        not null references public.users(id) on delete cascade,
  product_id  uuid        not null references public.products(id) on delete cascade,
  order_id    uuid        references public.orders(id) on delete set null,
  rating      smallint    not null check (rating between 1 and 5),
  comment     text,
  is_anonymous boolean     not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint reviews_user_order_product_key unique (user_id, order_id, product_id)
);

-- =====================================================
-- PAYMENT METHODS
-- =====================================================
-- Full PAN/CVV and payment provider tokens are NOT stored.
-- card_last_four stores ONLY the last 4 digits of the card number.
-- Generated columns provide masked/alias views for the app.

create table if not exists public.payment_methods (
  id               uuid        primary key default gen_random_uuid(),
  user_id          uuid        not null references public.users(id) on delete cascade,
  method_type      text        not null,
  card_last_four   text
    check (card_last_four is null or card_last_four ~ '^[0-9]{4}$'),
  card_holder_name text,
  card_type        text,
  expiry_month     smallint
    check (expiry_month is null or expiry_month between 1 and 12),
  expiry_year      smallint
    check (expiry_year is null or expiry_year between 2000 and 9999),
  is_default       boolean     not null default false,
  is_active        boolean     not null default true,
  card_number      text        generated always as (
    case
      when card_last_four is null then null
      else '****-****-****-' || card_last_four
    end
  ) stored,
  card_holder      text        generated always as (card_holder_name) stored,
  card_brand       text        generated always as (card_type) stored,
  expiry_date      text        generated always as (
    case
      when expiry_month is null or expiry_year is null then null
      else lpad(expiry_month::text, 2, '0') || '/' ||
           right(expiry_year::text, 2)
    end
  ) stored,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint payment_methods_expiry_pair check (
    (expiry_month is null) = (expiry_year is null)
  )
);

-- =====================================================
-- NOTIFICATIONS
-- =====================================================

create table if not exists public.notifications (
  id          uuid        primary key default gen_random_uuid(),
  user_id     uuid        not null references public.users(id) on delete cascade,
  title       text,
  message     text        not null,
  link        text,
  category    text,
  priority    text,
  type        text,
  metadata    jsonb,
  read_status boolean     not null default false,
  read_at     timestamptz,
  created_at  timestamptz not null default now()
);

-- =====================================================
-- NOTIFICATION SETTINGS
-- =====================================================
-- Preference fields intentionally allow NULL.
-- NULL means unset/unknown, not a preference chosen by the user.

create table if not exists public.notification_settings (
  id                       uuid        primary key default gen_random_uuid(),
  user_id                  uuid        not null unique references public.users(id) on delete cascade,
  email_new_order          boolean,
  email_order_confirmed    boolean,
  email_order_preparing    boolean,
  email_order_shipped      boolean,
  email_order_delivered    boolean,
  email_product_update     boolean,
  email_low_stock          boolean,
  email_promotional        boolean,
  app_new_order            boolean,
  app_order_confirmed      boolean,
  app_order_preparing      boolean,
  app_order_shipped        boolean,
  app_order_delivered      boolean,
  app_product_update       boolean,
  app_low_stock            boolean,
  app_promotional          boolean,
  push_orders              boolean,
  push_promotions          boolean,
  email_frequency          text
    check (email_frequency is null or email_frequency in (
      'immediate', 'daily', 'weekly', 'never'
    )),
  newsletter_subscribed    boolean,
  communication_language   text,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now()
);

-- =====================================================
-- LOGIN HISTORY
-- =====================================================

create table if not exists public.login_history (
  id         uuid        primary key default gen_random_uuid(),
  user_id    uuid        not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- =====================================================
-- PASSWORD HISTORY
-- =====================================================

create table if not exists public.password_history (
  id         uuid        primary key default gen_random_uuid(),
  user_id    uuid        not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- =====================================================
-- AUTH LOGS
-- =====================================================

create table if not exists public.auth_logs (
  id             uuid        primary key default gen_random_uuid(),
  user_id        uuid        references public.users(id) on delete set null,
  email          text        not null,
  activity_type  text        not null,
  metadata       jsonb       not null default '{}'::jsonb,
  user_agent     text,
  ip_address     text,
  created_at     timestamptz not null default now()
);

-- =====================================================
-- ADMIN AUDIT LOG
-- =====================================================

create table if not exists public.admin_audit_log (
  id                   uuid        primary key default gen_random_uuid(),
  admin_id             uuid        references public.users(id) on delete set null,
  action               text        not null,
  target_resource_type text,
  target_resource_id   text,
  target_user_id       uuid        references public.users(id) on delete set null,
  old_values           jsonb,
  new_values           jsonb,
  created_at           timestamptz not null default now()
);

-- =====================================================
-- INDEXES
-- =====================================================
-- =====================================================
-- USERS
-- =====================================================

create index if not exists idx_users_role     on public.users(role);
create index if not exists idx_users_created  on public.users(created_at);
create index if not exists idx_users_admins   on public.users(id) where role = 'admin';
create index if not exists idx_users_country  on public.users(country);
create index if not exists idx_users_city     on public.users(city);
create index if not exists idx_users_province on public.users(province);

-- =====================================================
-- PRODUCTS
-- =====================================================

create index if not exists idx_products_category        on public.products(category);
create index if not exists idx_products_brand           on public.products(brand);
create index if not exists idx_products_price           on public.products(price);
create index if not exists idx_products_stock           on public.products(stock);
create index if not exists idx_products_active          on public.products(stock) where stock > 0;
create index if not exists idx_products_category_price  on public.products(category, price);
create index if not exists idx_products_brand_category  on public.products(brand, category);
create index if not exists idx_products_stock_created   on public.products(stock, created_at desc);
create index if not exists products_active_category_idx on public.products(is_active, category);

-- =====================================================
-- ORDERS
-- =====================================================

create index if not exists idx_orders_user_id      on public.orders(user_id);
create index if not exists idx_orders_status       on public.orders(status);
create index if not exists idx_orders_created      on public.orders(created_at);
create index if not exists idx_orders_user_status  on public.orders(user_id, status);
create index if not exists idx_orders_pending      on public.orders(created_at) where status = 'pending';
create index if not exists orders_user_created_idx on public.orders(user_id, created_at desc);
create index if not exists orders_status_created_idx on public.orders(status, created_at desc);

-- =====================================================
-- ORDER ITEMS
-- =====================================================

create index if not exists idx_order_items_order_product on public.order_items(order_id, product_id);
create index if not exists order_items_order_id_idx      on public.order_items(order_id);
create index if not exists order_items_product_id_idx    on public.order_items(product_id);

-- =====================================================
-- CART
-- =====================================================

create index if not exists idx_cart_user_id      on public.cart(user_id);
create index if not exists idx_cart_product_id   on public.cart(product_id);
create index if not exists idx_cart_updated      on public.cart(updated_at desc);

-- =====================================================
-- WISHLIST
-- =====================================================

create index if not exists idx_wishlist_user_id      on public.wishlist(user_id);
create index if not exists idx_wishlist_product_id   on public.wishlist(product_id);

-- =====================================================
-- USER PROFILE ENTRIES
-- =====================================================

create index if not exists idx_user_profile_entries_user_id               on public.user_profile_entries(user_id);
create index if not exists user_profile_entries_user_type_primary_idx     on public.user_profile_entries(user_id, entry_type, is_primary desc);
create unique index if not exists user_profile_entries_one_primary_address
  on public.user_profile_entries(user_id)
  where entry_type = 'address' and is_primary = true;

-- =====================================================
-- REVIEWS
-- =====================================================

create index if not exists idx_reviews_product_id     on public.reviews(product_id);
create index if not exists idx_reviews_user_id        on public.reviews(user_id);
create index if not exists idx_reviews_order_id       on public.reviews(order_id);
create index if not exists idx_reviews_rating         on public.reviews(rating);
create index if not exists idx_reviews_product_rating on public.reviews(product_id, rating);
create index if not exists idx_reviews_created_rating on public.reviews(created_at desc, rating);
create index if not exists reviews_product_created_idx on public.reviews(product_id, created_at desc);

-- =====================================================
-- PAYMENT METHODS
-- =====================================================

-- One default payment method per user (partial unique index)
create unique index if not exists payment_methods_one_default_per_user
  on public.payment_methods (user_id)
  where is_default;

create index if not exists idx_payment_methods_user_id         on public.payment_methods(user_id);
create index if not exists payment_methods_user_created_idx    on public.payment_methods(user_id, created_at desc);

-- =====================================================
-- NOTIFICATIONS
-- =====================================================

create index if not exists idx_notifications_user_id           on public.notifications(user_id);
create index if not exists idx_notifications_read_status       on public.notifications(read_status);
create index if not exists idx_notifications_user_read_created on public.notifications(user_id, read_status, created_at desc);
create index if not exists idx_notifications_user_type_created on public.notifications(user_id, type, created_at desc);
create index if not exists idx_notifications_read_created      on public.notifications(read_status, created_at desc);
create index if not exists idx_notifications_unread            on public.notifications(user_id, created_at) where read_status = false;
create index if not exists notifications_user_created_idx      on public.notifications(user_id, created_at desc);
create index if not exists notifications_user_unread_idx       on public.notifications(user_id, created_at desc) where not read_status;

-- =====================================================
-- AUTH LOGS
-- =====================================================

create index if not exists idx_auth_logs_user_id          on public.auth_logs(user_id);
create index if not exists idx_auth_logs_email            on public.auth_logs(email);
create index if not exists idx_auth_logs_activity_type    on public.auth_logs(activity_type);
create index if not exists idx_auth_logs_created          on public.auth_logs(created_at);
create index if not exists idx_auth_logs_email_created    on public.auth_logs(email, created_at desc);
create index if not exists idx_auth_logs_activity_created on public.auth_logs(activity_type, created_at desc);
create index if not exists auth_logs_created_idx          on public.auth_logs(created_at desc);

-- =====================================================
-- ADMIN AUDIT LOG
-- =====================================================

create index if not exists idx_admin_audit_admin_id  on public.admin_audit_log(admin_id);
create index if not exists idx_admin_audit_action    on public.admin_audit_log(action);
create index if not exists idx_admin_audit_created   on public.admin_audit_log(created_at);
create index if not exists admin_audit_log_created_idx on public.admin_audit_log(created_at desc);
create index if not exists admin_audit_log_target_idx  on public.admin_audit_log(target_user_id, created_at desc);

-- =====================================================
-- LOGIN HISTORY
-- =====================================================

create index if not exists idx_login_history_user_id    on public.login_history(user_id);
create index if not exists idx_login_history_created_at on public.login_history(created_at desc);
create index if not exists login_history_user_created_idx on public.login_history(user_id, created_at desc);

-- =====================================================
-- PASSWORD HISTORY
-- =====================================================

create index if not exists idx_password_history_user_id    on public.password_history(user_id);
create index if not exists idx_password_history_created_at on public.password_history(created_at desc);
create index if not exists password_history_user_created_idx on public.password_history(user_id, created_at desc);
),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

revoke all on table private.phone_change_reservations
  from public, anon, authenticated;
grant all on table private.phone_change_reservations to service_role;

create table if not exists public.reviews (
  id          uuid        primary key default gen_random_uuid(),
  user_id     uuid        not null references public.users(id) on delete cascade,
  product_id  uuid        not null references public.products(id) on delete cascade,
  order_id    uuid        references public.orders(id) on delete set null,
  rating      smallint    not null check (rating between 1 and 5),
  comment     text,
  is_anonymous boolean     not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint reviews_user_order_product_key unique (user_id, order_id, product_id)
);

-- =====================================================
-- PAYMENT METHODS
-- =====================================================
-- Full PAN/CVV and payment provider tokens are NOT stored.
-- card_last_four stores ONLY the last 4 digits of the card number.
-- Generated columns provide masked/alias views for the app.

create table if not exists public.payment_methods (
  id               uuid        primary key default gen_random_uuid(),
  user_id          uuid        not null references public.users(id) on delete cascade,
  method_type      text        not null,
  card_last_four   text
    check (card_last_four is null or card_last_four ~ '^[0-9]{4}$'),
  card_holder_name text,
  card_type        text,
  expiry_month     smallint
    check (expiry_month is null or expiry_month between 1 and 12),
  expiry_year      smallint
    check (expiry_year is null or expiry_year between 2000 and 9999),
  is_default       boolean     not null default false,
  is_active        boolean     not null default true,
  card_number      text        generated always as (
    case
      when card_last_four is null then null
      else '****-****-****-' || card_last_four
    end
  ) stored,
  card_holder      text        generated always as (card_holder_name) stored,
  card_brand       text        generated always as (card_type) stored,
  expiry_date      text        generated always as (
    case
      when expiry_month is null or expiry_year is null then null
      else lpad(expiry_month::text, 2, '0') || '/' ||
           right(expiry_year::text, 2)
    end
  ) stored,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint payment_methods_expiry_pair check (
    (expiry_month is null) = (expiry_year is null)
  )
);

-- =====================================================
-- NOTIFICATIONS
-- =====================================================

create table if not exists public.notifications (
  id          uuid        primary key default gen_random_uuid(),
  user_id     uuid        not null references public.users(id) on delete cascade,
  title       text,
  message     text        not null,
  link        text,
  category    text,
  priority    text,
  type        text,
  metadata    jsonb,
  read_status boolean     not null default false,
  read_at     timestamptz,
  created_at  timestamptz not null default now()
);

-- =====================================================
-- NOTIFICATION SETTINGS
-- =====================================================
-- Preference fields intentionally allow NULL.
-- NULL means unset/unknown, not a preference chosen by the user.

create table if not exists public.notification_settings (
  id                       uuid        primary key default gen_random_uuid(),
  user_id                  uuid        not null unique references public.users(id) on delete cascade,
  email_new_order          boolean,
  email_order_confirmed    boolean,
  email_order_preparing    boolean,
  email_order_shipped      boolean,
  email_order_delivered    boolean,
  email_product_update     boolean,
  email_low_stock          boolean,
  email_promotional        boolean,
  app_new_order            boolean,
  app_order_confirmed      boolean,
  app_order_preparing      boolean,
  app_order_shipped        boolean,
  app_order_delivered      boolean,
  app_product_update       boolean,
  app_low_stock            boolean,
  app_promotional          boolean,
  push_orders              boolean,
  push_promotions          boolean,
  email_frequency          text
    check (email_frequency is null or email_frequency in (
      'immediate', 'daily', 'weekly', 'never'
    )),
  newsletter_subscribed    boolean,
  communication_language   text,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now()
);

-- =====================================================
-- LOGIN HISTORY
-- =====================================================

create table if not exists public.login_history (
  id         uuid        primary key default gen_random_uuid(),
  user_id    uuid        not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- =====================================================
-- PASSWORD HISTORY
-- =====================================================

create table if not exists public.password_history (
  id         uuid        primary key default gen_random_uuid(),
  user_id    uuid        not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- =====================================================
-- AUTH LOGS
-- =====================================================

create table if not exists public.auth_logs (
  id             uuid        primary key default gen_random_uuid(),
  user_id        uuid        references public.users(id) on delete set null,
  email          text        not null,
  activity_type  text        not null,
  metadata       jsonb       not null default '{}'::jsonb,
  user_agent     text,
  ip_address     text,
  created_at     timestamptz not null default now()
);

-- =====================================================
-- ADMIN AUDIT LOG
-- =====================================================

create table if not exists public.admin_audit_log (
  id                   uuid        primary key default gen_random_uuid(),
  admin_id             uuid        references public.users(id) on delete set null,
  action               text        not null,
  target_resource_type text,
  target_resource_id   text,
  target_user_id       uuid        references public.users(id) on delete set null,
  old_values           jsonb,
  new_values           jsonb,
  created_at           timestamptz not null default now()
);

-- =====================================================
-- INDEXES
-- =====================================================
-- =====================================================
-- USERS
-- =====================================================

create index if not exists idx_users_role     on public.users(role);
create index if not exists idx_users_created  on public.users(created_at);
create index if not exists idx_users_admins   on public.users(id) where role = 'admin';
create index if not exists idx_users_country  on public.users(country);
create index if not exists idx_users_city     on public.users(city);
create index if not exists idx_users_province on public.users(province);

-- =====================================================
-- PRODUCTS
-- =====================================================

create index if not exists idx_products_category        on public.products(category);
create index if not exists idx_products_brand           on public.products(brand);
create index if not exists idx_products_price           on public.products(price);
create index if not exists idx_products_stock           on public.products(stock);
create index if not exists idx_products_active          on public.products(stock) where stock > 0;
create index if not exists idx_products_category_price  on public.products(category, price);
create index if not exists idx_products_brand_category  on public.products(brand, category);
create index if not exists idx_products_stock_created   on public.products(stock, created_at desc);
create index if not exists products_active_category_idx on public.products(is_active, category);

-- =====================================================
-- ORDERS
-- =====================================================

create index if not exists idx_orders_user_id      on public.orders(user_id);
create index if not exists idx_orders_status       on public.orders(status);
create index if not exists idx_orders_created      on public.orders(created_at);
create index if not exists idx_orders_user_status  on public.orders(user_id, status);
create index if not exists idx_orders_pending      on public.orders(created_at) where status = 'pending';
create index if not exists orders_user_created_idx on public.orders(user_id, created_at desc);
create index if not exists orders_status_created_idx on public.orders(status, created_at desc);

-- =====================================================
-- ORDER ITEMS
-- =====================================================

create index if not exists idx_order_items_order_product on public.order_items(order_id, product_id);
create index if not exists order_items_order_id_idx      on public.order_items(order_id);
create index if not exists order_items_product_id_idx    on public.order_items(product_id);

-- =====================================================
-- CART
-- =====================================================

create index if not exists idx_cart_user_id      on public.cart(user_id);
create index if not exists idx_cart_product_id   on public.cart(product_id);
create index if not exists idx_cart_updated      on public.cart(updated_at desc);

-- =====================================================
-- WISHLIST
-- =====================================================

create index if not exists idx_wishlist_user_id      on public.wishlist(user_id);
create index if not exists idx_wishlist_product_id   on public.wishlist(product_id);

-- =====================================================
-- USER PROFILE ENTRIES
-- =====================================================

create index if not exists idx_user_profile_entries_user_id               on public.user_profile_entries(user_id);
create index if not exists user_profile_entries_user_type_primary_idx     on public.user_profile_entries(user_id, entry_type, is_primary desc);
create unique index if not exists user_profile_entries_one_primary_address
  on public.user_profile_entries(user_id)
  where entry_type = 'address' and is_primary = true;

-- =====================================================
-- REVIEWS
-- =====================================================

create index if not exists idx_reviews_product_id     on public.reviews(product_id);
create index if not exists idx_reviews_user_id        on public.reviews(user_id);
create index if not exists idx_reviews_order_id       on public.reviews(order_id);
create index if not exists idx_reviews_rating         on public.reviews(rating);
create index if not exists idx_reviews_product_rating on public.reviews(product_id, rating);
create index if not exists idx_reviews_created_rating on public.reviews(created_at desc, rating);
create index if not exists reviews_product_created_idx on public.reviews(product_id, created_at desc);

-- =====================================================
-- PAYMENT METHODS
-- =====================================================

-- One default payment method per user (partial unique index)
create unique index if not exists payment_methods_one_default_per_user
  on public.payment_methods (user_id)
  where is_default;

create index if not exists idx_payment_methods_user_id         on public.payment_methods(user_id);
create index if not exists payment_methods_user_created_idx    on public.payment_methods(user_id, created_at desc);

-- =====================================================
-- NOTIFICATIONS
-- =====================================================

create index if not exists idx_notifications_user_id           on public.notifications(user_id);
create index if not exists idx_notifications_read_status       on public.notifications(read_status);
create index if not exists idx_notifications_user_read_created on public.notifications(user_id, read_status, created_at desc);
create index if not exists idx_notifications_user_type_created on public.notifications(user_id, type, created_at desc);
create index if not exists idx_notifications_read_created      on public.notifications(read_status, created_at desc);
create index if not exists idx_notifications_unread            on public.notifications(user_id, created_at) where read_status = false;
create index if not exists notifications_user_created_idx      on public.notifications(user_id, created_at desc);
create index if not exists notifications_user_unread_idx       on public.notifications(user_id, created_at desc) where not read_status;

-- =====================================================
-- AUTH LOGS
-- =====================================================

create index if not exists idx_auth_logs_user_id          on public.auth_logs(user_id);
create index if not exists idx_auth_logs_email            on public.auth_logs(email);
create index if not exists idx_auth_logs_activity_type    on public.auth_logs(activity_type);
create index if not exists idx_auth_logs_created          on public.auth_logs(created_at);
create index if not exists idx_auth_logs_email_created    on public.auth_logs(email, created_at desc);
create index if not exists idx_auth_logs_activity_created on public.auth_logs(activity_type, created_at desc);
create index if not exists auth_logs_created_idx          on public.auth_logs(created_at desc);

-- =====================================================
-- ADMIN AUDIT LOG
-- =====================================================

create index if not exists idx_admin_audit_admin_id  on public.admin_audit_log(admin_id);
create index if not exists idx_admin_audit_action    on public.admin_audit_log(action);
create index if not exists idx_admin_audit_created   on public.admin_audit_log(created_at);
create index if not exists admin_audit_log_created_idx on public.admin_audit_log(created_at desc);
create index if not exists admin_audit_log_target_idx  on public.admin_audit_log(target_user_id, created_at desc);

-- =====================================================
-- LOGIN HISTORY
-- =====================================================

create index if not exists idx_login_history_user_id    on public.login_history(user_id);
create index if not exists idx_login_history_created_at on public.login_history(created_at desc);
create index if not exists login_history_user_created_idx on public.login_history(user_id, created_at desc);

-- =====================================================
-- PASSWORD HISTORY
-- =====================================================

create index if not exists idx_password_history_user_id    on public.password_history(user_id);
create index if not exists idx_password_history_created_at on public.password_history(created_at desc);
create index if not exists password_history_user_created_idx on public.password_history(user_id, created_at desc);
