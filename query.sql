DO $$ 
DECLARE
    r RECORD;
BEGIN
    FOR r IN (SELECT tablename FROM pg_tables WHERE schemaname = 'public') LOOP
        EXECUTE 'DROP TABLE IF EXISTS public.' || quote_ident(r.tablename) || ' CASCADE;';
    END LOOP;
END $$;

DROP SCHEMA public CASCADE;
CREATE SCHEMA public;
GRANT ALL ON SCHEMA public TO postgres;
GRANT ALL ON SCHEMA public TO anon;
GRANT ALL ON SCHEMA public TO authenticated;
DELETE FROM auth.users;
TRUNCATE TABLE auth.users CASCADE;

-- shutdown
do $$
declare v_job_id int;
begin
  for v_job_id in
    select jobid from cron.job
    where jobname = 'cleanup-unverified-users'
  loop
    perform cron.unschedule(v_job_id);
  end loop;
end $$;

-- drop 
drop function if exists public.cleanup_expired_unverified_users();

-- drop extension
drop extension if exists pg_cron;

-- =====================================================
-- 01_EXTENSIONS_SCHEMAS.SQL
-- Hikaru Bouken – E-Commerce System
-- =====================================================
-- Purpose : Enable required extensions and create schemas
-- Run order: 1st – must run before all other scripts
-- Idempotent: YES (safe to run multiple times)
-- =====================================================

-- =====================================================
-- EXTENSIONS
-- =====================================================

create extension if not exists "uuid-ossp";   -- UUID generation
create extension if not exists "pgcrypto";    -- Password hashing, gen_random_bytes
create extension if not exists "pg_cron";     -- Scheduled jobs

-- =====================================================
-- SCHEMAS
-- =====================================================

-- private  : Internal helper functions (not exposed via PostgREST)
-- private_admin : Reserved for future privileged admin-only functions
create schema if not exists private;
create schema if not exists private_admin;

-- Revoke public access to private schemas
revoke all on schema private       from public, anon, authenticated;
revoke all on schema private_admin from public, anon, authenticated;

-- Allow service_role to use private schemas
grant usage on schema private       to service_role;
grant usage on schema private_admin to service_role;

-- =====================================================
-- 02_TABLES_CORE.SQL
-- Hikaru Bouken – E-Commerce System
-- =====================================================
-- Purpose : Create all core tables
-- Run order: 2nd – after 01_extensions_schemas.sql
-- Idempotent: YES (uses CREATE TABLE IF NOT EXISTS)
-- =====================================================

-- =====================================================
-- USERS
-- =====================================================

create table if not exists public.users (
  id          uuid        primary key references auth.users(id) on delete cascade,
  name        text,
  email       text        unique,
  phone       text,
  address     text,
  avatar_url  text,
  role        text        not null default 'customer'
                          check (role in ('customer', 'admin')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Structured address fields (added via migration 12; idempotent)
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS country     TEXT,
  ADD COLUMN IF NOT EXISTS province    TEXT,
  ADD COLUMN IF NOT EXISTS city        TEXT,
  ADD COLUMN IF NOT EXISTS district    TEXT,
  ADD COLUMN IF NOT EXISTS subdistrict TEXT,
  ADD COLUMN IF NOT EXISTS postal_code TEXT,
  ADD COLUMN IF NOT EXISTS street      TEXT;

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
  id              uuid        primary key default uuid_generate_v4(),
  name            text        not null,
  slug            text        unique not null,
  description     text,
  brand           text,
  category        text,
  price           numeric     not null check (price >= 0),
  stock           integer     not null default 0 check (stock >= 0),
  image_url       text,
  tags            text[],
  tax_rate        numeric     not null default 0
                              check (tax_rate >= 0 and tax_rate <= 100),
  payment_methods text[]      not null default array['card', 'cod'],
  is_active       boolean     not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- image_urls array and discount_price (added via migration 11; idempotent)
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS image_urls     text[],
  ADD COLUMN IF NOT EXISTS discount_price numeric;

-- Migrate existing single image_url to image_urls array (safe to re-run)
UPDATE public.products
SET image_urls = ARRAY[image_url]
WHERE image_url IS NOT NULL
  AND (image_urls IS NULL OR array_length(image_urls, 1) IS NULL);

-- Note: image_url kept for backward compatibility; new code should use image_urls

-- =====================================================
-- CATEGORIES
-- =====================================================

create table if not exists public.categories (
  id          uuid        primary key default uuid_generate_v4(),
  name        text        unique not null,
  slug        text        unique not null,
  description text,
  image_url   text,
  sort_order  integer     not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- =====================================================
-- ORDERS
-- =====================================================

create table if not exists public.orders (
  id               uuid        primary key default uuid_generate_v4(),
  user_id          uuid        references public.users(id) on delete set null,
  order_number     text        unique,
  total_price      numeric     not null check (total_price >= 0),
  payment_method   text        check (payment_method in ('card', 'cod')),
  shipping_method  text        not null check (shipping_method in ('standard', 'express')),
  carrier          text        not null check (carrier in ('dhl', 'jne', 'jnt', 'fedex')),
  shipping_address text,
  status           text        not null default 'pending'
                               check (status in (
                                 'pending','processing','confirmed',
                                 'preparing','shipped','delivered',
                                 'cancelled','canceled_request'
                               )),
  tracking_number  text,
  cancel_reason    text,
  processed_at     timestamptz,
  invoice_url      text,
  notes            text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

COMMENT ON COLUMN public.orders.notes IS 'Customer notes or special instructions for the order';

-- =====================================================
-- ORDER ITEMS
-- =====================================================

create table if not exists public.order_items (
  id          uuid        primary key default uuid_generate_v4(),
  order_id    uuid        references public.orders(id) on delete cascade,
  product_id  uuid        references public.products(id) on delete set null,
  quantity    integer     not null check (quantity > 0),
  price       numeric     not null check (price >= 0),
  created_at  timestamptz not null default now()
);

-- =====================================================
-- CART
-- =====================================================

create table if not exists public.cart (
  id          uuid        primary key default uuid_generate_v4(),
  user_id     uuid        not null references public.users(id) on delete cascade,
  product_id  uuid        not null references public.products(id) on delete cascade,
  quantity    integer     not null default 1 check (quantity > 0),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, product_id)
);

-- =====================================================
-- WISHLIST
-- =====================================================

create table if not exists public.wishlist (
  id          uuid        primary key default uuid_generate_v4(),
  user_id     uuid        not null references public.users(id) on delete cascade,
  product_id  uuid        not null references public.products(id) on delete cascade,
  created_at  timestamptz not null default now(),
  unique (user_id, product_id)
);

-- =====================================================
-- REVIEWS
-- =====================================================

create table if not exists public.reviews (
  id          uuid        primary key default uuid_generate_v4(),
  user_id     uuid        not null references public.users(id) on delete cascade,
  product_id  uuid        not null references public.products(id) on delete cascade,
  order_id    uuid        references public.orders(id) on delete set null,
  rating      integer     not null check (rating between 1 and 5),
  comment     text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, product_id)
);

-- =====================================================
-- COUPONS
-- =====================================================

create table if not exists public.coupons (
  id              uuid        primary key default uuid_generate_v4(),
  code            text        unique not null,
  description     text,
  discount_type   text        check (discount_type in ('percentage', 'fixed')),
  discount_value  numeric     not null check (discount_value > 0),
  max_uses        integer,
  current_uses    integer     not null default 0,
  valid_from      timestamptz,
  valid_until     timestamptz,
  status          text        not null default 'active'
                              check (status in ('active', 'inactive', 'expired')),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- =====================================================
-- COUPON USAGE
-- =====================================================

create table if not exists public.coupon_usage (
  id               uuid        primary key default uuid_generate_v4(),
  coupon_id        uuid        not null references public.coupons(id) on delete cascade,
  user_id          uuid        not null references public.users(id) on delete cascade,
  order_id         uuid        not null references public.orders(id) on delete cascade,
  discount_amount  numeric     not null,
  used_at          timestamptz not null default now()
);

-- =====================================================
-- SHIPPING METHODS
-- =====================================================

create table if not exists public.shipping_methods (
  id              uuid        primary key default uuid_generate_v4(),
  name            text        unique not null,
  code            text        unique not null,
  description     text,
  base_cost       numeric     not null default 0,
  estimated_days  integer,
  is_active       boolean     not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- =====================================================
-- NOTIFICATIONS
-- =====================================================

create table if not exists public.notifications (
  id          uuid        primary key default uuid_generate_v4(),
  user_id     uuid        not null references public.users(id) on delete cascade,
  title       text,
  message     text        not null,
  link        text,
  category    text        not null default 'general',
  priority    text        not null default 'normal',
  metadata    jsonb,
  read_status boolean     not null default false,
  read_at     timestamptz,
  type        text        not null default 'info',
  created_at  timestamptz not null default now()
);

-- =====================================================
-- NOTIFICATION SETTINGS
-- =====================================================

create table if not exists public.notification_settings (
  id                   uuid        primary key default uuid_generate_v4(),
  user_id              uuid        unique not null references public.users(id) on delete cascade,
  email_notifications  boolean     not null default true,
  push_notifications   boolean     not null default true,
  order_updates        boolean     not null default true,
  promotions           boolean     not null default false,
  newsletter           boolean     not null default false,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

-- =====================================================
-- AUTH LOGS
-- =====================================================

create table if not exists public.auth_logs (
  id             uuid        primary key default uuid_generate_v4(),
  email          text        not null,
  activity_type  text        not null,
  metadata       jsonb       not null default '{}',
  user_agent     text,
  ip_address     text,
  created_at     timestamptz not null default now()
);

-- =====================================================
-- USER SESSIONS
-- =====================================================

create table if not exists public.user_sessions (
  id             uuid        primary key default uuid_generate_v4(),
  user_id        uuid        not null references public.users(id) on delete cascade,
  session_token  text        unique not null,
  ip_address     text,
  user_agent     text,
  last_activity  timestamptz not null default now(),
  expires_at     timestamptz not null,
  created_at     timestamptz not null default now()
);

-- =====================================================
-- ADMIN AUDIT LOG
-- =====================================================

create table if not exists public.admin_audit_log (
  id                   uuid        primary key default uuid_generate_v4(),
  admin_id             uuid        references public.users(id) on delete set null,
  action               text        not null,
  target_user_id       uuid        references public.users(id) on delete set null,
  target_resource_type text,
  target_resource_id   uuid,
  old_values           jsonb,
  new_values           jsonb,
  ip_address           text,
  user_agent           text,
  created_at           timestamptz not null default now()
);

-- =====================================================
-- VERIFICATION LOGS
-- =====================================================

create table if not exists public.verification_logs (
  id                   uuid        primary key default uuid_generate_v4(),
  user_id              uuid        references public.users(id) on delete cascade,
  email                text,
  activity             text,
  verification_method  text,
  status               text        not null default 'pending'
                                   check (status in (
                                     'pending','verification_attempt','warning_unverified',
                                     'deleted_unverified','verification_success','verification_failed'
                                   )),
  metadata             jsonb       not null default '{}',
  user_agent           text,
  ip_address           text,
  created_at           timestamptz not null default now()
);

-- =====================================================
-- PAYMENT METHODS
-- =====================================================

create table if not exists public.payment_methods (
  id               uuid        primary key default uuid_generate_v4(),
  user_id          uuid        not null references public.users(id) on delete cascade,
  type             text        not null,
  card_last_four   text,
  expiry_month     integer,
  expiry_year      integer,
  billing_address  text,
  is_default       boolean     not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- =====================================================
-- LOGIN HISTORY
-- =====================================================

create table if not exists public.login_history (
  id         uuid        primary key default gen_random_uuid(),
  user_id    uuid        not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- =====================================================
-- PASSWORD HISTORY
-- =====================================================

create table if not exists public.password_history (
  id         uuid        primary key default gen_random_uuid(),
  user_id    uuid        not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- =====================================================
-- 03_INDEXES.SQL
-- Hikaru Bouken – E-Commerce System
-- =====================================================
-- Purpose : Create all indexes for query performance
-- Run order: 3rd – after 02_tables_core.sql
-- Idempotent: YES (uses CREATE INDEX IF NOT EXISTS)
-- =====================================================

-- =====================================================
-- USERS
-- =====================================================

create index if not exists idx_users_email        on public.users(email);
create index if not exists idx_users_role         on public.users(role);
create index if not exists idx_users_created      on public.users(created_at);
create index if not exists idx_users_admins       on public.users(id) where role = 'admin';
create index if not exists idx_users_country      on public.users(country);
create index if not exists idx_users_city         on public.users(city);
create index if not exists idx_users_province     on public.users(province);

-- =====================================================
-- PRODUCTS
-- =====================================================

create index if not exists idx_products_slug            on public.products(slug);
create index if not exists idx_products_category        on public.products(category);
create index if not exists idx_products_brand           on public.products(brand);
create index if not exists idx_products_price           on public.products(price);
create index if not exists idx_products_stock           on public.products(stock);
create index if not exists idx_products_active          on public.products(stock) where stock > 0;
create index if not exists idx_products_category_price  on public.products(category, price);
create index if not exists idx_products_brand_category  on public.products(brand, category);
create index if not exists idx_products_stock_created   on public.products(stock, created_at desc);

-- =====================================================
-- CATEGORIES
-- =====================================================

create index if not exists idx_categories_slug on public.categories(slug);

-- =====================================================
-- ORDERS
-- =====================================================

create index if not exists idx_orders_user_id      on public.orders(user_id);
create index if not exists idx_orders_status       on public.orders(status);
create index if not exists idx_orders_created      on public.orders(created_at);
create index if not exists idx_orders_user_status  on public.orders(user_id, status);
create index if not exists idx_orders_pending      on public.orders(created_at) where status = 'pending';

-- =====================================================
-- ORDER ITEMS
-- =====================================================

create index if not exists idx_order_items_order_id      on public.order_items(order_id);
create index if not exists idx_order_items_product_id    on public.order_items(product_id);
create index if not exists idx_order_items_order_product on public.order_items(order_id, product_id);

-- =====================================================
-- CART
-- =====================================================

create index if not exists idx_cart_user_id      on public.cart(user_id);
create index if not exists idx_cart_user_product on public.cart(user_id, product_id);
create index if not exists idx_cart_updated      on public.cart(updated_at desc);

-- =====================================================
-- WISHLIST
-- =====================================================

create index if not exists idx_wishlist_user_id      on public.wishlist(user_id);
create index if not exists idx_wishlist_user_product on public.wishlist(user_id, product_id);

-- =====================================================
-- REVIEWS
-- =====================================================

create index if not exists idx_reviews_product_id     on public.reviews(product_id);
create index if not exists idx_reviews_user_id        on public.reviews(user_id);
create index if not exists idx_reviews_rating         on public.reviews(rating);
create index if not exists idx_reviews_product_rating on public.reviews(product_id, rating);
create index if not exists idx_reviews_created_rating on public.reviews(created_at desc, rating);

-- =====================================================
-- COUPONS
-- =====================================================

create index if not exists idx_coupons_code        on public.coupons(code);
create index if not exists idx_coupons_status      on public.coupons(status);
create index if not exists idx_coupons_valid_until on public.coupons(valid_until);

-- =====================================================
-- COUPON USAGE
-- =====================================================

create index if not exists idx_coupon_usage_coupon_id on public.coupon_usage(coupon_id);
create index if not exists idx_coupon_usage_user_id   on public.coupon_usage(user_id);
create index if not exists idx_coupon_usage_order_id  on public.coupon_usage(order_id);

-- =====================================================
-- NOTIFICATIONS
-- =====================================================

create index if not exists idx_notifications_user_id           on public.notifications(user_id);
create index if not exists idx_notifications_read_status       on public.notifications(read_status);
create index if not exists idx_notifications_user_read_created on public.notifications(user_id, read_status, created_at desc);
create index if not exists idx_notifications_user_type_created on public.notifications(user_id, type, created_at desc);
create index if not exists idx_notifications_read_created      on public.notifications(read_status, created_at desc);
create index if not exists idx_notifications_unread            on public.notifications(user_id, created_at) where read_status = false;

-- =====================================================
-- AUTH LOGS
-- =====================================================

create index if not exists idx_auth_logs_email            on public.auth_logs(email);
create index if not exists idx_auth_logs_activity_type    on public.auth_logs(activity_type);
create index if not exists idx_auth_logs_created          on public.auth_logs(created_at);
create index if not exists idx_auth_logs_email_created    on public.auth_logs(email, created_at desc);
create index if not exists idx_auth_logs_activity_created on public.auth_logs(activity_type, created_at desc);

-- =====================================================
-- USER SESSIONS
-- =====================================================

create index if not exists idx_user_sessions_user_id on public.user_sessions(user_id);
create index if not exists idx_user_sessions_token   on public.user_sessions(session_token);
create index if not exists idx_user_sessions_expires on public.user_sessions(expires_at);

-- =====================================================
-- ADMIN AUDIT LOG
-- =====================================================

create index if not exists idx_admin_audit_admin_id on public.admin_audit_log(admin_id);
create index if not exists idx_admin_audit_action   on public.admin_audit_log(action);
create index if not exists idx_admin_audit_created  on public.admin_audit_log(created_at);

-- =====================================================
-- VERIFICATION LOGS
-- =====================================================

create index if not exists idx_verification_logs_user_id    on public.verification_logs(user_id);
create index if not exists idx_verification_logs_status     on public.verification_logs(status);
create index if not exists idx_verification_logs_created_at on public.verification_logs(created_at);

-- =====================================================
-- PAYMENT METHODS
-- =====================================================

create index if not exists idx_payment_methods_user_id on public.payment_methods(user_id);
create index if not exists idx_payment_methods_default on public.payment_methods(user_id, is_default);

-- =====================================================
-- LOGIN HISTORY
-- =====================================================

create index if not exists idx_login_history_user_id   on public.login_history(user_id);
create index if not exists idx_login_history_created_at on public.login_history(created_at desc);

-- =====================================================
-- PASSWORD HISTORY
-- =====================================================

create index if not exists idx_password_history_user_id    on public.password_history(user_id);
create index if not exists idx_password_history_created_at on public.password_history(created_at desc);

-- =====================================================
-- 04_FUNCTIONS.SQL
-- Hikaru Bouken – E-Commerce System
-- =====================================================
-- Purpose : Helper functions, triggers, RLS, permissions,
--           realtime publications
-- Run order: 4th – after 03_indexes.sql
-- Idempotent: YES (uses CREATE OR REPLACE, DROP IF EXISTS)
-- =====================================================

-- =====================================================
-- SECTION 1 – HELPER / VALIDATION FUNCTIONS
-- All live in the `private` schema (hidden from PostgREST)
-- =====================================================

-- Check whether the currently authenticated user is an admin
create or replace function private.is_admin()
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.users
    where id = auth.uid()
      and role = 'admin'
  );
$$;

-- Alias kept for backwards compatibility
create or replace function private.can_access_admin()
returns boolean
language sql
security definer
set search_path = public
as $$
  select auth.uid() is not null and private.is_admin();
$$;

-- Safe is_admin that never raises – used in RLS policies
create or replace function private.is_admin_safe()
returns boolean
language sql
security definer
set search_path = public
as $$
  select coalesce(private.is_admin(), false);
$$;

-- ── Validation helpers ───────────────────────────────────────────────────────
-- Drop first to allow parameter renames (CREATE OR REPLACE does not permit it)
drop function if exists private.validate_email(text);
drop function if exists private.validate_phone(text);
drop function if exists private.validate_slug(text);
drop function if exists private.validate_price(numeric);
drop function if exists private.validate_stock(integer);
drop function if exists private.validate_rating(integer);

create or replace function private.validate_email(p_email text)
returns boolean
language sql
security definer
set search_path = public
as $$
  select p_email ~ '^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$';
$$;

create or replace function private.validate_phone(p_phone text)
returns boolean
language sql
security definer
set search_path = public
as $$
  select p_phone is null or p_phone ~ '^\+?[1-9]\d{1,14}$';
$$;

create or replace function private.validate_slug(p_slug text)
returns boolean
language sql
security definer
set search_path = public
as $$
  select p_slug ~ '^[a-z0-9\-]+$' and length(p_slug) between 3 and 100;
$$;

create or replace function private.validate_price(p_price numeric)
returns boolean
language sql
security definer
set search_path = public
as $$
  select p_price >= 0 and p_price <= 999999999.99;
$$;

create or replace function private.validate_stock(p_stock integer)
returns boolean
language sql
security definer
set search_path = public
as $$
  select p_stock >= 0 and p_stock <= 9999999;
$$;

create or replace function private.validate_rating(p_rating integer)
returns boolean
language sql
security definer
set search_path = public
as $$
  select p_rating between 1 and 5;
$$;

-- =====================================================
-- SECTION 2 – ROLE MANAGEMENT FUNCTIONS
-- =====================================================

drop function if exists private.validate_role_assignment(uuid, text);
-- Validate that a role assignment is permitted
create or replace function private.validate_role_assignment(
  p_target_user_id uuid,
  p_new_role        text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_current_role text;
  v_admin_count  integer;
begin
  if not private.is_admin() then
    raise exception 'Permission denied: admin access required';
  end if;

  if p_new_role not in ('customer', 'admin') then
    raise exception 'Invalid role: %', p_new_role;
  end if;

  select role into v_current_role from public.users where id = p_target_user_id;
  if v_current_role is null then
    raise exception 'User not found';
  end if;

  -- Prevent demoting the last admin
  if p_new_role = 'customer' and v_current_role = 'admin' then
    select count(*) into v_admin_count from public.users where role = 'admin';
    if v_admin_count <= 1 then
      raise exception 'Cannot demote the last admin user';
    end if;
  end if;

  return true;
end;
$$;

-- ── Audit logger ─────────────────────────────────────────────────────────────

drop function if exists private.log_admin_action(text, uuid, text, uuid, jsonb, jsonb);

create or replace function private.log_admin_action(
  p_action               text,
  p_target_user_id       uuid    default null,
  p_target_resource_type text    default null,
  p_target_resource_id   uuid    default null,
  p_old_values           jsonb   default null,
  p_new_values           jsonb   default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.admin_audit_log (
    admin_id, action, target_user_id, target_resource_type,
    target_resource_id, old_values, new_values
  ) values (
    auth.uid(), p_action, p_target_user_id, p_target_resource_type,
    p_target_resource_id, p_old_values, p_new_values
  );
end;
$$;

-- ── Role-change functions ─────────────────────────────────────────────────────

drop function if exists private.promote_to_admin(uuid, text);
create or replace function private.promote_to_admin(
  p_target_user_id uuid,
  p_reason          text default 'Admin promotion'
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_old_role text;
begin
  if not private.is_admin() then
    raise exception 'Permission denied: admin access required';
  end if;

  select role into v_old_role from public.users where id = p_target_user_id;
  if v_old_role is null then raise exception 'User not found'; end if;
  if v_old_role = 'admin' then return false; end if;

  update public.users set role = 'admin', updated_at = now()
  where id = p_target_user_id;

  perform private.log_admin_action(
    'promote_to_admin', p_target_user_id, 'user', p_target_user_id,
    jsonb_build_object('role', v_old_role),
    jsonb_build_object('role', 'admin', 'reason', p_reason)
  );

  return true;
end;
$$;

drop function if exists private.demote_from_admin(uuid, text);
create or replace function private.demote_from_admin(
  p_target_user_id uuid,
  p_reason          text default 'Admin demotion'
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_old_role    text;
  v_admin_count integer;
begin
  if not private.is_admin() then
    raise exception 'Permission denied: admin access required';
  end if;
  if p_target_user_id = auth.uid() then
    raise exception 'Cannot demote yourself';
  end if;

  select role into v_old_role from public.users where id = p_target_user_id;
  if v_old_role is null then raise exception 'User not found'; end if;
  if v_old_role != 'admin' then return false; end if;

  select count(*) into v_admin_count from public.users where role = 'admin';
  if v_admin_count <= 1 then
    raise exception 'Cannot demote the last admin user';
  end if;

  update public.users set role = 'customer', updated_at = now()
  where id = p_target_user_id;

  perform private.log_admin_action(
    'demote_from_admin', p_target_user_id, 'user', p_target_user_id,
    jsonb_build_object('role', v_old_role),
    jsonb_build_object('role', 'customer', 'reason', p_reason)
  );

  return true;
end;
$$;

drop function if exists private.assign_user_role(uuid, text, text);
create or replace function private.assign_user_role(
  p_target_user_id uuid,
  p_new_role        text,
  p_reason          text default 'Role assignment'
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_old_role text;
begin
  perform private.validate_role_assignment(p_target_user_id, p_new_role);

  select role into v_old_role from public.users where id = p_target_user_id;
  if v_old_role = p_new_role then return false; end if;

  update public.users set role = p_new_role, updated_at = now()
  where id = p_target_user_id;

  perform private.log_admin_action(
    'role_change', p_target_user_id, 'user', p_target_user_id,
    jsonb_build_object('old_role', v_old_role),
    jsonb_build_object('new_role', p_new_role, 'reason', p_reason)
  );

  return true;
end;
$$;

-- ── Verification activity logger ──────────────────────────────────────────────

create or replace function private.log_verification_activity(
  p_user_id    uuid,
  p_email      text,
  p_status     text,
  p_user_agent text default null,
  p_ip_address text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.verification_logs (user_id, email, status, user_agent, ip_address)
  values (p_user_id, p_email, p_status, p_user_agent, p_ip_address);
end;
$$;

-- =====================================================
-- SECTION 3 – TRIGGER FUNCTIONS
-- =====================================================

-- Auto-update `updated_at` timestamp
create or replace function private.handle_updated_at()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Create public.users row + notification settings when an auth user is created
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users (id, name, email, role)
  values (
    new.id,
    coalesce(trim(new.raw_user_meta_data ->> 'name'), split_part(new.email, '@', 1)),
    new.email,
    coalesce(new.raw_user_meta_data ->> 'role', 'customer')
  )
  on conflict (id) do update set
    email      = excluded.email,
    name       = excluded.name,
    updated_at = now();

  insert into public.notification_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
exception when others then
  raise notice 'handle_new_user error: %', sqlerrm;
  return new;
end;
$$;

-- ── Validation trigger functions ──────────────────────────────────────────────

create or replace function private.validate_product_data()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not private.validate_slug(new.slug) then
    raise exception 'Invalid product slug: %', new.slug;
  end if;
  if not private.validate_price(new.price) then
    raise exception 'Invalid product price: %', new.price;
  end if;
  if not private.validate_stock(new.stock) then
    raise exception 'Invalid product stock: %', new.stock;
  end if;
  return new;
end;
$$;

create or replace function private.validate_user_data()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.email is not null and not private.validate_email(new.email) then
    raise exception 'Invalid email format: %', new.email;
  end if;
  if new.phone is not null and not private.validate_phone(new.phone) then
    raise exception 'Invalid phone format: %', new.phone;
  end if;
  if new.role not in ('customer', 'admin') then
    raise exception 'Invalid user role: %', new.role;
  end if;
  if new.name is not null then
    new.name := trim(new.name);
  end if;
  return new;
end;
$$;

create or replace function private.validate_order_data()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not private.validate_price(new.total_price) then
    raise exception 'Invalid order total price: %', new.total_price;
  end if;
  if new.payment_method not in ('card', 'cod') then
    raise exception 'Invalid payment method: %', new.payment_method;
  end if;
  if new.shipping_method not in ('standard', 'express', 'overnight') then
    raise exception 'Invalid shipping method: %', new.shipping_method;
  end if;
  if new.status not in (
    'pending','processing','confirmed','preparing',
    'shipped','delivered','cancelled','canceled_request'
  ) then
    raise exception 'Invalid order status: %', new.status;
  end if;
  return new;
end;
$$;

create or replace function private.validate_review_data()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not private.validate_rating(new.rating) then
    raise exception 'Invalid review rating: %', new.rating;
  end if;
  return new;
end;
$$;

-- =====================================================
-- SECTION 4 – TRIGGERS
-- =====================================================

-- Auth: create public profile on signup
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- updated_at triggers – applied to every table that has the column
do $$
declare
  t text;
begin
  for t in
    select table_name
    from information_schema.columns
    where table_schema = 'public'
      and column_name  = 'updated_at'
  loop
    execute format(
      'drop trigger if exists trg_%I_updated_at on public.%I',
      t, t
    );
    execute format(
      'create trigger trg_%I_updated_at '
      'before update on public.%I '
      'for each row execute function private.handle_updated_at()',
      t, t
    );
  end loop;
end $$;

-- Validation triggers
drop trigger if exists trg_validate_product on public.products;
create trigger trg_validate_product
  before insert or update on public.products
  for each row execute function private.validate_product_data();

drop trigger if exists trg_validate_user on public.users;
create trigger trg_validate_user
  before insert or update on public.users
  for each row execute function private.validate_user_data();

drop trigger if exists trg_validate_order on public.orders;
create trigger trg_validate_order
  before insert or update on public.orders
  for each row execute function private.validate_order_data();

drop trigger if exists trg_validate_review on public.reviews;
create trigger trg_validate_review
  before insert or update on public.reviews
  for each row execute function private.validate_review_data();

-- =====================================================
-- SECTION 5 – UTILITY / APPLICATION-FACING FUNCTIONS
-- =====================================================

-- List all admin users (for use by backend/service_role only)
create or replace function private.get_admin_users()
returns table (
  id              uuid,
  email           text,
  name            text,
  role            text,
  created_at      timestamptz,
  last_sign_in_at timestamptz
)
language sql
security definer
set search_path = public
as $$
  select
    u.id,
    u.email,
    u.name,
    u.role,
    u.created_at,
    au.last_sign_in_at
  from public.users u
  left join auth.users au on u.id = au.id
  where u.role = 'admin'
  order by u.created_at desc;
$$;

-- Return permissions set for a given user
drop function if exists private.get_user_permissions(uuid);
create or replace function private.get_user_permissions(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role        text;
  v_permissions jsonb;
begin
  select role into v_role from public.users where id = p_user_id;
  if v_role is null then return '{"role":null,"permissions":[]}'::jsonb; end if;

  case v_role
    when 'admin' then
      v_permissions := to_jsonb(array[
        'read_all_users','write_all_users','delete_users',
        'manage_orders','manage_products','manage_categories',
        'view_analytics','system_settings','audit_logs',
        'manage_notifications','bulk_operations'
      ]);
    when 'customer' then
      v_permissions := to_jsonb(array[
        'read_own_profile','write_own_profile',
        'read_own_orders','create_orders','cancel_own_orders',
        'manage_cart','manage_wishlist','write_reviews',
        'read_own_notifications'
      ]);
    else
      v_permissions := '[]'::jsonb;
  end case;

  return jsonb_build_object('role', v_role, 'permissions', v_permissions);
end;
$$;

-- Full-text product search with filtering
drop function if exists private.search_products(text, text, text, numeric, numeric, boolean, integer, integer);
create or replace function private.search_products(
  p_search_term    text    default null,
  p_category       text    default null,
  p_brand          text    default null,
  p_min_price      numeric default null,
  p_max_price      numeric default null,
  p_in_stock       boolean default true,
  p_limit          integer default 50,
  p_offset         integer default 0
)
returns table (
  id          uuid,
  name        text,
  slug        text,
  description text,
  brand       text,
  category    text,
  price       numeric,
  stock       integer,
  image_url   text,
  tags        text[],
  created_at  timestamptz
)
language sql
security definer
set search_path = public
as $$
  select
    p.id, p.name, p.slug, p.description, p.brand, p.category,
    p.price, p.stock, p.image_url, p.tags, p.created_at
  from public.products p
  where p.is_active = true
    and (p_search_term is null or (
      p.name        ilike '%' || p_search_term || '%' or
      p.description ilike '%' || p_search_term || '%' or
      p.brand       ilike '%' || p_search_term || '%' or
      p.category    ilike '%' || p_search_term || '%'
    ))
    and (p_category  is null or p.category = p_category)
    and (p_brand     is null or p.brand    = p_brand)
    and (p_min_price is null or p.price   >= p_min_price)
    and (p_max_price is null or p.price   <= p_max_price)
    and (not p_in_stock or p.stock > 0)
  order by
    case when p_search_term is not null then
      case
        when p.name  ilike p_search_term               then 1
        when p.name  ilike '%' || p_search_term        then 2
        when p.brand ilike p_search_term               then 3
        else 4
      end
    else 0
    end,
    p.created_at desc
  limit  p_limit
  offset p_offset;
$$;

-- =====================================================
-- SECTION 6 – REALTIME PUBLICATION
-- =====================================================

-- Drop and recreate to ensure the table list is current
drop publication if exists supabase_realtime;
create publication supabase_realtime;

alter publication supabase_realtime
  add table
    public.orders,
    public.notifications,
    public.products,
    public.cart,
    public.wishlist;

-- =====================================================
-- SECTION 7 – PERMISSION GRANTS
-- =====================================================

-- Schema usage
grant usage on schema public to service_role, authenticated, anon;

-- Tables
grant all     on public.users                 to service_role;
grant all     on public.products              to service_role;
grant all     on public.categories            to service_role;
grant all     on public.orders                to service_role;
grant all     on public.order_items           to service_role;
grant all     on public.cart                  to service_role;
grant all     on public.wishlist              to service_role;
grant all     on public.reviews               to service_role;
grant all     on public.coupons               to service_role;
grant all     on public.coupon_usage          to service_role;
grant all     on public.shipping_methods      to service_role;
grant all     on public.notifications         to service_role;
grant all     on public.notification_settings to service_role;
grant all     on public.auth_logs             to service_role;
grant all     on public.user_sessions         to service_role;
grant all     on public.admin_audit_log       to service_role;
grant all     on public.verification_logs     to service_role;
grant all     on public.payment_methods       to service_role;
grant all     on public.login_history         to service_role;
grant all     on public.password_history      to service_role;

grant select, insert, update         on public.users                 to authenticated;
grant select                         on public.products              to authenticated, anon;
grant select                         on public.categories            to authenticated, anon;
grant select                         on public.shipping_methods      to authenticated, anon;
grant select, insert, update, delete on public.orders                to authenticated;
grant select, insert                 on public.order_items           to authenticated;
grant select, insert, update, delete on public.cart                  to authenticated;
grant select, insert, delete         on public.wishlist              to authenticated;
grant select, insert, update, delete on public.reviews               to authenticated;
grant select                         on public.coupons               to authenticated;
grant select, insert                 on public.coupon_usage          to authenticated;
grant select, insert, update, delete on public.notifications         to authenticated;
grant select, insert, update         on public.notification_settings to authenticated;
grant select, insert, update, delete on public.user_sessions         to authenticated;
grant select, insert, update, delete on public.payment_methods       to authenticated;
grant select, insert                 on public.login_history         to authenticated;
grant select, insert                 on public.password_history      to authenticated;
-- auth_logs & admin_audit_log: no direct grants to authenticated (RLS covers admin-only reads)

-- Functions
grant execute on function private.is_admin()               to authenticated, service_role;
grant execute on function private.can_access_admin()       to authenticated, service_role;
grant execute on function private.is_admin_safe()          to authenticated, service_role;
grant execute on function private.validate_email(text)     to authenticated;
grant execute on function private.validate_phone(text)     to authenticated;
grant execute on function private.validate_slug(text)      to authenticated;
grant execute on function private.validate_price(numeric)  to authenticated;
grant execute on function private.validate_stock(integer)  to authenticated;
grant execute on function private.validate_rating(integer) to authenticated;
grant execute on function private.validate_role_assignment(uuid, text)     to service_role;
grant execute on function private.log_admin_action(text, uuid, text, uuid, jsonb, jsonb) to service_role;
grant execute on function private.promote_to_admin(uuid, text)             to service_role;
grant execute on function private.demote_from_admin(uuid, text)            to service_role;
grant execute on function private.assign_user_role(uuid, text, text)       to service_role;
grant execute on function private.log_verification_activity(uuid, text, text, text, text) to service_role;
grant execute on function private.handle_updated_at()                      to service_role;
grant execute on function private.handle_new_user()                        to service_role;
grant execute on function private.validate_product_data()                  to service_role;
grant execute on function private.validate_user_data()                     to service_role;
grant execute on function private.validate_order_data()                    to service_role;
grant execute on function private.validate_review_data()                   to service_role;
grant execute on function private.get_admin_users()                        to service_role;
grant execute on function private.get_user_permissions(uuid)               to service_role;
grant execute on function private.search_products(text,text,text,numeric,numeric,boolean,integer,integer) to authenticated, service_role;

-- Reload PostgREST schema cache
notify pgrst, 'reload schema';

-- =====================================================
-- 05_RLS_POLICIES.SQL
-- Hikaru Bouken – E-Commerce System
-- =====================================================
-- Purpose : Row-Level Security for all public tables
-- Run order: 5th – after 04_functions_triggers_grants.sql
-- Idempotent: YES (DROP IF EXISTS before every CREATE POLICY)
-- =====================================================
-- Strategy:
--   anon         → read-only on truly public data (products, categories, shipping)
--   authenticated → own rows only; admin role gets broader access
--   service_role  → full bypass (backend operations)
-- =====================================================

-- =====================================================
-- ENABLE RLS (idempotent)
-- =====================================================

alter table public.users                 enable row level security;
alter table public.products              enable row level security;
alter table public.categories            enable row level security;
alter table public.orders                enable row level security;
alter table public.order_items           enable row level security;
alter table public.cart                  enable row level security;
alter table public.wishlist              enable row level security;
alter table public.reviews               enable row level security;
alter table public.coupons               enable row level security;
alter table public.coupon_usage          enable row level security;
alter table public.shipping_methods      enable row level security;
alter table public.notifications         enable row level security;
alter table public.notification_settings enable row level security;
alter table public.auth_logs             enable row level security;
alter table public.user_sessions         enable row level security;
alter table public.admin_audit_log       enable row level security;
alter table public.verification_logs     enable row level security;
alter table public.payment_methods       enable row level security;
alter table public.login_history         enable row level security;
alter table public.password_history      enable row level security;

-- =====================================================
-- USERS
-- =====================================================

drop policy if exists "users_read_own_profile"  on public.users;
drop policy if exists "users_update_own_profile" on public.users;
drop policy if exists "admin_all_users"          on public.users;
drop policy if exists "service_role_users"       on public.users;
-- legacy names
drop policy if exists "users_read_all_profiles"  on public.users;
drop policy if exists "admin_read_all_users"     on public.users;
drop policy if exists "admin_update_users"       on public.users;
drop policy if exists "service_role_users_all"   on public.users;
drop policy if exists "admin_full_access_users"  on public.users;
drop policy if exists "users_own_profile"        on public.users;
drop policy if exists "users_own_update"         on public.users;

create policy "users_read_own_profile"
on public.users for select
to authenticated
using (auth.uid() = id);

create policy "users_update_own_profile"
on public.users for update
to authenticated
using  (auth.uid() = id)
with check (
  auth.uid() = id
  -- prevent self-promotion; role must stay the same
  and role = (select role from public.users where id = auth.uid())
);

create policy "admin_all_users"
on public.users for all
to authenticated
using      (private.is_admin_safe())
with check (private.is_admin_safe());

create policy "service_role_users"
on public.users for all
to service_role
using      (true)
with check (true);

-- =====================================================
-- PRODUCTS
-- =====================================================

drop policy if exists "products_public_read"          on public.products;
drop policy if exists "products_read_active_anonymous" on public.products;
drop policy if exists "products_read_active"          on public.products;
drop policy if exists "admin_all_products"            on public.products;
drop policy if exists "service_role_products"         on public.products;
-- legacy
drop policy if exists "admin_read_all_products"  on public.products;
drop policy if exists "admin_create_products"    on public.products;
drop policy if exists "admin_update_products"    on public.products;
drop policy if exists "admin_delete_products"    on public.products;
drop policy if exists "service_role_products_all" on public.products;
drop policy if exists "products_admin_full"      on public.products;

create policy "products_public_read"
on public.products for select
using (is_active = true);        -- anon + authenticated can read active products

create policy "admin_all_products"
on public.products for all
to authenticated
using      (private.is_admin_safe())
with check (private.is_admin_safe());

create policy "service_role_products"
on public.products for all
to service_role
using      (true)
with check (true);

-- =====================================================
-- CATEGORIES
-- =====================================================

drop policy if exists "categories_public_read"   on public.categories;
drop policy if exists "admin_all_categories"     on public.categories;
drop policy if exists "service_role_categories"  on public.categories;
-- legacy
drop policy if exists "categories_read"           on public.categories;
drop policy if exists "admin_insert_categories"   on public.categories;
drop policy if exists "admin_update_categories"   on public.categories;
drop policy if exists "admin_delete_categories"   on public.categories;
drop policy if exists "service_role_categories_all" on public.categories;

create policy "categories_public_read"
on public.categories for select
using (true);

create policy "admin_all_categories"
on public.categories for all
to authenticated
using      (private.is_admin_safe())
with check (private.is_admin_safe());

create policy "service_role_categories"
on public.categories for all
to service_role
using      (true)
with check (true);

-- =====================================================
-- ORDERS
-- =====================================================

drop policy if exists "orders_own"            on public.orders;
drop policy if exists "orders_admin"          on public.orders;
drop policy if exists "service_role_orders"   on public.orders;
-- legacy
drop policy if exists "users_read_own_orders"   on public.orders;
drop policy if exists "users_create_own_orders" on public.orders;
drop policy if exists "users_update_own_orders" on public.orders;
drop policy if exists "admin_read_all_orders"   on public.orders;
drop policy if exists "admin_update_orders"     on public.orders;
drop policy if exists "service_role_orders_all" on public.orders;
drop policy if exists "orders_user_access"      on public.orders;
drop policy if exists "orders_admin_access"     on public.orders;
drop policy if exists "admin_all_orders"        on public.orders;

create policy "orders_own"
on public.orders for all
to authenticated
using      (user_id = auth.uid())
with check (user_id = auth.uid());

create policy "orders_admin"
on public.orders for all
to authenticated
using      (private.is_admin_safe())
with check (private.is_admin_safe());

create policy "service_role_orders"
on public.orders for all
to service_role
using      (true)
with check (true);

-- =====================================================
-- ORDER ITEMS
-- =====================================================

drop policy if exists "order_items_own"            on public.order_items;
drop policy if exists "order_items_admin"          on public.order_items;
drop policy if exists "service_role_order_items"   on public.order_items;
-- legacy
drop policy if exists "users_read_own_order_items"   on public.order_items;
drop policy if exists "users_create_own_order_items" on public.order_items;
drop policy if exists "admin_read_all_order_items"   on public.order_items;
drop policy if exists "service_role_order_items_all" on public.order_items;
drop policy if exists "order_items_user_access"      on public.order_items;
drop policy if exists "order_items_admin_access"     on public.order_items;

create policy "order_items_own"
on public.order_items for all
to authenticated
using (
  exists (
    select 1 from public.orders
    where orders.id = order_items.order_id
      and orders.user_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.orders
    where orders.id = order_items.order_id
      and orders.user_id = auth.uid()
  )
);

create policy "order_items_admin"
on public.order_items for all
to authenticated
using      (private.is_admin_safe())
with check (private.is_admin_safe());

create policy "service_role_order_items"
on public.order_items for all
to service_role
using      (true)
with check (true);

-- =====================================================
-- CART
-- =====================================================

drop policy if exists "cart_own"           on public.cart;
drop policy if exists "cart_admin"         on public.cart;
drop policy if exists "service_role_cart"  on public.cart;
-- legacy
drop policy if exists "users_read_own_cart"    on public.cart;
drop policy if exists "users_insert_own_cart"  on public.cart;
drop policy if exists "users_update_own_cart"  on public.cart;
drop policy if exists "users_delete_own_cart"  on public.cart;
drop policy if exists "admin_read_all_carts"   on public.cart;
drop policy if exists "service_role_cart_all"  on public.cart;
drop policy if exists "cart_user_full"         on public.cart;
drop policy if exists "cart_admin_access"      on public.cart;

create policy "cart_own"
on public.cart for all
to authenticated
using      (user_id = auth.uid())
with check (user_id = auth.uid());

create policy "cart_admin"
on public.cart for all
to authenticated
using      (private.is_admin_safe())
with check (private.is_admin_safe());

create policy "service_role_cart"
on public.cart for all
to service_role
using      (true)
with check (true);

-- =====================================================
-- WISHLIST
-- =====================================================

drop policy if exists "wishlist_own"           on public.wishlist;
drop policy if exists "wishlist_admin"         on public.wishlist;
drop policy if exists "service_role_wishlist"  on public.wishlist;
-- legacy
drop policy if exists "users_read_own_wishlist"    on public.wishlist;
drop policy if exists "users_insert_own_wishlist"  on public.wishlist;
drop policy if exists "users_delete_own_wishlist"  on public.wishlist;
drop policy if exists "service_role_wishlist_all"  on public.wishlist;
drop policy if exists "wishlist_user_full"         on public.wishlist;
drop policy if exists "wishlist_admin_access"      on public.wishlist;

create policy "wishlist_own"
on public.wishlist for all
to authenticated
using      (user_id = auth.uid())
with check (user_id = auth.uid());

create policy "wishlist_admin"
on public.wishlist for all
to authenticated
using      (private.is_admin_safe())
with check (private.is_admin_safe());

create policy "service_role_wishlist"
on public.wishlist for all
to service_role
using      (true)
with check (true);

-- =====================================================
-- REVIEWS
-- =====================================================

drop policy if exists "reviews_own"           on public.reviews;
drop policy if exists "reviews_public_read"   on public.reviews;
drop policy if exists "reviews_admin"         on public.reviews;
drop policy if exists "service_role_reviews"  on public.reviews;
-- legacy
drop policy if exists "users_read_own_reviews"    on public.reviews;
drop policy if exists "users_insert_own_reviews"  on public.reviews;
drop policy if exists "users_update_own_reviews"  on public.reviews;
drop policy if exists "users_delete_own_reviews"  on public.reviews;
drop policy if exists "admin_update_reviews"      on public.reviews;
drop policy if exists "admin_delete_reviews"      on public.reviews;
drop policy if exists "service_role_reviews_all"  on public.reviews;
drop policy if exists "reviews_user"              on public.reviews;

create policy "reviews_public_read"
on public.reviews for select
using (true);   -- anyone can read reviews

create policy "reviews_own"
on public.reviews for all
to authenticated
using      (user_id = auth.uid())
with check (user_id = auth.uid());

create policy "reviews_admin"
on public.reviews for all
to authenticated
using      (private.is_admin_safe())
with check (private.is_admin_safe());

create policy "service_role_reviews"
on public.reviews for all
to service_role
using      (true)
with check (true);

-- =====================================================
-- COUPONS
-- =====================================================

drop policy if exists "coupons_public_read"   on public.coupons;
drop policy if exists "admin_all_coupons"     on public.coupons;
drop policy if exists "service_role_coupons"  on public.coupons;
-- legacy
drop policy if exists "coupons_read_active"       on public.coupons;
drop policy if exists "admin_read_all_coupons"    on public.coupons;
drop policy if exists "admin_insert_coupons"      on public.coupons;
drop policy if exists "admin_update_coupons"      on public.coupons;
drop policy if exists "service_role_coupons_all"  on public.coupons;

create policy "coupons_public_read"
on public.coupons for select
using (status = 'active');

create policy "admin_all_coupons"
on public.coupons for all
to authenticated
using      (private.is_admin_safe())
with check (private.is_admin_safe());

create policy "service_role_coupons"
on public.coupons for all
to service_role
using      (true)
with check (true);

-- =====================================================
-- COUPON USAGE
-- =====================================================

drop policy if exists "coupon_usage_own"           on public.coupon_usage;
drop policy if exists "admin_all_coupon_usage"     on public.coupon_usage;
drop policy if exists "service_role_coupon_usage"  on public.coupon_usage;
-- legacy
drop policy if exists "users_read_own_coupon_usage"   on public.coupon_usage;
drop policy if exists "users_insert_coupon_usage"     on public.coupon_usage;
drop policy if exists "admin_read_all_coupon_usage"   on public.coupon_usage;
drop policy if exists "service_role_coupon_usage_all" on public.coupon_usage;

create policy "coupon_usage_own"
on public.coupon_usage for all
to authenticated
using      (user_id = auth.uid())
with check (user_id = auth.uid());

create policy "admin_all_coupon_usage"
on public.coupon_usage for all
to authenticated
using      (private.is_admin_safe())
with check (private.is_admin_safe());

create policy "service_role_coupon_usage"
on public.coupon_usage for all
to service_role
using      (true)
with check (true);

-- =====================================================
-- SHIPPING METHODS
-- =====================================================

drop policy if exists "shipping_public_read"   on public.shipping_methods;
drop policy if exists "admin_all_shipping"     on public.shipping_methods;
drop policy if exists "service_role_shipping"  on public.shipping_methods;
-- legacy
drop policy if exists "shipping_methods_read"            on public.shipping_methods;
drop policy if exists "admin_insert_shipping_methods"    on public.shipping_methods;
drop policy if exists "admin_update_shipping_methods"    on public.shipping_methods;
drop policy if exists "admin_delete_shipping_methods"    on public.shipping_methods;
drop policy if exists "service_role_shipping_methods_all" on public.shipping_methods;

create policy "shipping_public_read"
on public.shipping_methods for select
using (true);

create policy "admin_all_shipping"
on public.shipping_methods for all
to authenticated
using      (private.is_admin_safe())
with check (private.is_admin_safe());

create policy "service_role_shipping"
on public.shipping_methods for all
to service_role
using      (true)
with check (true);

-- =====================================================
-- NOTIFICATIONS
-- =====================================================

drop policy if exists "notifications_own"           on public.notifications;
drop policy if exists "admin_all_notifications"     on public.notifications;
drop policy if exists "service_role_notifications"  on public.notifications;
-- legacy
drop policy if exists "users_read_own_notifications"    on public.notifications;
drop policy if exists "users_update_own_notifications"  on public.notifications;
drop policy if exists "users_delete_own_notifications"  on public.notifications;
drop policy if exists "admin_read_all_notifications"    on public.notifications;
drop policy if exists "service_role_notifications_all"  on public.notifications;
drop policy if exists "notifications_user_access"       on public.notifications;
drop policy if exists "notifications_admin_access"      on public.notifications;

create policy "notifications_own"
on public.notifications for all
to authenticated
using      (user_id = auth.uid())
with check (user_id = auth.uid());

create policy "admin_all_notifications"
on public.notifications for all
to authenticated
using      (private.is_admin_safe())
with check (private.is_admin_safe());

create policy "service_role_notifications"
on public.notifications for all
to service_role
using      (true)
with check (true);

-- =====================================================
-- NOTIFICATION SETTINGS
-- =====================================================

drop policy if exists "notification_settings_own"           on public.notification_settings;
drop policy if exists "admin_all_notification_settings"     on public.notification_settings;
drop policy if exists "service_role_notification_settings"  on public.notification_settings;
-- legacy
drop policy if exists "users_read_own_notification_settings"   on public.notification_settings;
drop policy if exists "users_update_own_notification_settings" on public.notification_settings;
drop policy if exists "service_role_notification_settings_all" on public.notification_settings;
drop policy if exists "notification_settings_user_full"        on public.notification_settings;
drop policy if exists "notification_settings_admin_access"     on public.notification_settings;

create policy "notification_settings_own"
on public.notification_settings for all
to authenticated
using      (user_id = auth.uid())
with check (user_id = auth.uid());

create policy "admin_all_notification_settings"
on public.notification_settings for all
to authenticated
using      (private.is_admin_safe())
with check (private.is_admin_safe());

create policy "service_role_notification_settings"
on public.notification_settings for all
to service_role
using      (true)
with check (true);

-- =====================================================
-- AUTH LOGS
-- =====================================================

drop policy if exists "admin_read_auth_logs"    on public.auth_logs;
drop policy if exists "service_role_auth_logs"  on public.auth_logs;
-- legacy
drop policy if exists "auth_logs_admin_only"    on public.auth_logs;
drop policy if exists "service_role_auth_logs_all" on public.auth_logs;
drop policy if exists "admin_view_logs"         on public.auth_logs;

create policy "admin_read_auth_logs"
on public.auth_logs for select
to authenticated
using (private.is_admin_safe());

create policy "service_role_auth_logs"
on public.auth_logs for all
to service_role
using      (true)
with check (true);

-- =====================================================
-- USER SESSIONS
-- =====================================================

drop policy if exists "sessions_own"           on public.user_sessions;
drop policy if exists "admin_all_sessions"     on public.user_sessions;
drop policy if exists "service_role_sessions"  on public.user_sessions;
-- legacy
drop policy if exists "users_read_own_sessions"    on public.user_sessions;
drop policy if exists "users_delete_own_sessions"  on public.user_sessions;
drop policy if exists "service_role_user_sessions_all" on public.user_sessions;
drop policy if exists "sessions_user"              on public.user_sessions;
drop policy if exists "sessions_admin"             on public.user_sessions;

create policy "sessions_own"
on public.user_sessions for all
to authenticated
using      (user_id = auth.uid())
with check (user_id = auth.uid());

create policy "admin_all_sessions"
on public.user_sessions for all
to authenticated
using      (private.is_admin_safe())
with check (private.is_admin_safe());

create policy "service_role_sessions"
on public.user_sessions for all
to service_role
using      (true)
with check (true);

-- =====================================================
-- ADMIN AUDIT LOG
-- =====================================================

drop policy if exists "admin_read_audit_logs"     on public.admin_audit_log;
drop policy if exists "service_role_audit_log"    on public.admin_audit_log;
-- legacy
drop policy if exists "admin_audit_log_admin"          on public.admin_audit_log;
drop policy if exists "service_role_admin_audit_log_all" on public.admin_audit_log;

create policy "admin_read_audit_logs"
on public.admin_audit_log for select
to authenticated
using (private.is_admin_safe());

create policy "service_role_audit_log"
on public.admin_audit_log for all
to service_role
using      (true)
with check (true);

-- =====================================================
-- VERIFICATION LOGS
-- =====================================================

drop policy if exists "service_role_verification_logs" on public.verification_logs;
drop policy if exists "admin_read_verification_logs"   on public.verification_logs;
-- legacy
drop policy if exists "service_logs_only" on public.verification_logs;

create policy "admin_read_verification_logs"
on public.verification_logs for select
to authenticated
using (private.is_admin_safe());

create policy "service_role_verification_logs"
on public.verification_logs for all
to service_role
using      (true)
with check (true);

-- =====================================================
-- PAYMENT METHODS
-- =====================================================

drop policy if exists "payment_methods_own"           on public.payment_methods;
drop policy if exists "admin_read_payment_methods"    on public.payment_methods;
drop policy if exists "service_role_payment_methods"  on public.payment_methods;
-- legacy
drop policy if exists "users_read_own_payment_methods"    on public.payment_methods;
drop policy if exists "users_insert_own_payment_methods"  on public.payment_methods;
drop policy if exists "users_update_own_payment_methods"  on public.payment_methods;
drop policy if exists "users_delete_own_payment_methods"  on public.payment_methods;
drop policy if exists "admin_read_all_payment_methods"    on public.payment_methods;
drop policy if exists "service_role_payment_methods_all"  on public.payment_methods;

create policy "payment_methods_own"
on public.payment_methods for all
to authenticated
using      (user_id = auth.uid())
with check (user_id = auth.uid());

create policy "admin_read_payment_methods"
on public.payment_methods for select
to authenticated
using (private.is_admin_safe());

create policy "service_role_payment_methods"
on public.payment_methods for all
to service_role
using      (true)
with check (true);

-- =====================================================
-- LOGIN HISTORY
-- =====================================================

drop policy if exists "Users can view their own login history"   on public.login_history;
drop policy if exists "Users can insert their own login history" on public.login_history;
drop policy if exists "Service role can view login history"      on public.login_history;
drop policy if exists "Service role can insert login history"    on public.login_history;
drop policy if exists "Users can update login history"           on public.login_history;
drop policy if exists "Users can delete login history"           on public.login_history;

create policy "Users can view their own login history"
on public.login_history
for select
to authenticated
using (
  auth.uid() = user_id
);

create policy "Users can insert their own login history"
on public.login_history
for insert
to authenticated
with check (
  auth.uid() = user_id
);

create policy "Service role can view login history"
on public.login_history
for select
to service_role
using (true);

create policy "Service role can insert login history"
on public.login_history
for insert
to service_role
with check (true);

-- =====================================================
-- PASSWORD HISTORY
-- =====================================================

drop policy if exists "Users can view their own password history"   on public.password_history;
drop policy if exists "Users can insert their own password history" on public.password_history;
drop policy if exists "Service role can view password history"      on public.password_history;
drop policy if exists "Service role can insert password history"    on public.password_history;
drop policy if exists "Users can update password history"           on public.password_history;
drop policy if exists "Users can delete password history"           on public.password_history;

create policy "Users can view their own password history"
on public.password_history
for select
to authenticated
using (
  auth.uid() = user_id
);

create policy "Users can insert their own password history"
on public.password_history
for insert
to authenticated
with check (
  auth.uid() = user_id
);

create policy "Service role can view password history"
on public.password_history
for select
to service_role
using (true);

create policy "Service role can insert password history"
on public.password_history
for insert
to service_role
with check (true);

-- =====================================================
-- 06_CRON_AUTOMATION.SQL
-- Hikaru Bouken – E-Commerce System
-- =====================================================
-- Purpose : Scheduled cleanup of unverified auth users
-- Run order: 6th – after 05_rls_policies.sql
-- Idempotent: YES (uses CREATE OR REPLACE, drops old schedules)
-- =====================================================
-- Logic:
--   Every minute pg_cron calls cleanup_expired_unverified_users()
--   • Users unverified for 4–5 min → warning logged
--   • Users unverified for > 5 min → deleted (admin role excluded)
-- =====================================================

-- Ensure pg_cron extension exists and is configured
create extension if not exists pg_cron;

-- Configure pg_cron to run in the background (if not already configured)
-- This ensures the cron scheduler is active
do $$
begin
  -- Check if cron extension is properly loaded
  if not exists (select 1 from pg_extension where extname = 'pg_cron') then
    -- In hosted Supabase environments pg_cron may not be enabled by default.
    -- If cron is unavailable, consider enabling it via your DB settings
    -- or run this cleanup as a scheduled Edge Function instead.
    raise notice 'pg_cron extension not found, please enable it in Supabase';
  end if;
end $$;

-- =====================================================
-- CLEANUP FUNCTION
-- =====================================================

create or replace function private.cleanup_expired_unverified_users()
returns table (
  users_warned  bigint,
  users_deleted bigint,
  execution_time text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_start        timestamp := now();
  v_warned_count bigint    := 0;
  v_deleted_count bigint   := 0;
  v_deleted_public bigint  := 0;
  v_deleted_auth   bigint  := 0;
begin
  -- ── 1. Warn users who have been unverified for 4–5 minutes ──────────────
  insert into public.verification_logs (user_id, email, status, created_at)
  select
    au.id,
    au.email,
    'warning_unverified',
    now()
  from auth.users au
  where au.email_confirmed_at is null
    and au.created_at < now() - interval '4 minutes'
    and au.created_at >= now() - interval '5 minutes'
    -- only warn once
    and not exists (
      select 1 from public.verification_logs vl
      where vl.user_id = au.id
        and vl.status = 'warning_unverified'
    )
    -- never touch admin accounts
    and not exists (
      select 1 from public.users pu
      where pu.id = au.id
        and pu.role = 'admin'
    );

  get diagnostics v_warned_count = row_count;

  -- ── 2. Log before deletion ───────────────────────────────────────────────
  insert into public.verification_logs (user_id, email, status, created_at)
  select
    au.id,
    au.email,
    'deleted_unverified',
    now()
  from auth.users au
  where au.email_confirmed_at is null
    and au.created_at < now() - interval '5 minutes'
    and not exists (
      select 1
      from public.users pu
      where pu.id = au.id
        and pu.role = 'admin'
    )
    and not exists (
      select 1
      from public.verification_logs vl
      where vl.user_id = au.id
        and vl.status = 'deleted_unverified'
    );

  -- ── 3. Delete from public.users first (if exists) ───────────────────────
  delete from public.users u
  where u.id in (
    select au.id
    from auth.users au
    where au.email_confirmed_at is null
      and au.created_at < now() - interval '5 minutes'
      and not exists (
        select 1 from public.users pu
        where pu.id = au.id
          and pu.role = 'admin'
      )
  );

  get diagnostics v_deleted_public = row_count;

  -- ── 4. Delete from auth.users ───────────────────────────────────────────
  delete from auth.users au
  where au.email_confirmed_at is null
    and au.created_at < now() - interval '5 minutes'
    and not exists (
      select 1 from public.users pu
      where pu.id = au.id
        and pu.role = 'admin'
    );

  get diagnostics v_deleted_auth = row_count;

  v_deleted_count := greatest(
    coalesce(v_deleted_public, 0),
    coalesce(v_deleted_auth, 0)
  );

  return query
  select
    v_warned_count,
    v_deleted_count,
    format('Execution time: %s', now() - v_start);
end;
$$;

-- ── Permissions ───────────────────────────────────────────────────────────────
revoke execute on function private.cleanup_expired_unverified_users()
  from anon, authenticated;

grant execute on function private.cleanup_expired_unverified_users()
  to service_role;

-- =====================================================
-- DUPLICATE-SCHEDULE CLEANUP HELPER
-- =====================================================

create or replace function private.cleanup_duplicate_schedules()
returns table (
  jobs_removed bigint,
  job_names    text[]
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rec          record;
  v_removed      bigint  := 0;
  v_removed_names text[] := '{}';
begin
  -- Keep only the lowest jobid per name; unschedule all others
  for v_rec in
    select jobid, jobname
    from cron.job
    where jobname in (
      select jobname from cron.job
      group by jobname having count(*) > 1
    )
    order by jobname, jobid desc   -- newest first → these are the duplicates
  loop
    -- Skip if this is the oldest (surviving) entry for this name
    continue when not exists (
      select 1 from cron.job j2
      where j2.jobname = v_rec.jobname
        and j2.jobid   > v_rec.jobid
    );

    perform cron.unschedule(v_rec.jobid);
    v_removed       := v_removed + 1;
    v_removed_names := v_removed_names || v_rec.jobname;
  end loop;

  return query select v_removed, v_removed_names;
end;
$$;

revoke execute on function private.cleanup_duplicate_schedules()
  from anon, authenticated;

grant execute on function private.cleanup_duplicate_schedules()
  to service_role;

-- =====================================================
-- SCHEDULE CRON JOB
-- Removes any existing schedules with the same name first
-- to stay idempotent across repeated runs.
-- =====================================================

do $$
declare
  v_job_id integer;
begin
  for v_job_id in
    select jobid from cron.job
    where jobname = 'cleanup-unverified-users'
  loop
    perform cron.unschedule(v_job_id);
    raise notice 'Removed existing cron job id: %', v_job_id;
  end loop;
end $$;

select cron.schedule(
  'cleanup-unverified-users',
  '* * * * *',      -- every minute
  $cmd$
    select * from private.cleanup_expired_unverified_users();
  $cmd$
);

-- ── Verification ──────────────────────────────────────────────────────────────
select jobid, jobname, schedule, active
from cron.job
where jobname = 'cleanup-unverified-users';

-- =====================================================
-- SEED TEST ACCOUNTS  [TESTING / STAGING ONLY]
-- =====================================================
-- HOW TO USE
-- ──────────────────────────────────────────────────
-- STEP A – Create test users in Supabase Dashboard:
--   Authentication → Users → Invite / Add user
--
--   Test Admin:
--     Email    : admin-test@hikaru.jp
--     Password : (set in dashboard)
--     ✓ Mark email as confirmed
--
--   Test Customer:
--     Email    : customer-test@hikaru.jp
--     Password : (set in dashboard)
--     ✓ Mark email as confirmed
--
-- STEP B – Run this script.
--   It will find those auth users and:
--     • Sync their profile into public.users
--     • Set correct role  (admin / customer)
--     • Mark email as verified in auth.users
--     • Insert notification settings
-- =====================================================

-- ── GUARD: refuse to run seed on production schemas ──────────────────────────
-- If you really need to bypass this check, comment it out.
do $$
begin
  if exists (
    select 1 from public.users
    where role = 'admin'
      and email not like '%test%'
      and email not like '%hikaru.jp'
    limit 1
  ) then
    raise exception
      'Seed script aborted: production admin accounts detected. '
      'Provision production users via the blocks above instead.';
  end if;
end $$;

-- ── Sync test admin user ──────────────────────────────────────────────────────

do $$
declare
  v_admin_id uuid;
begin
  -- Look up the auth user created via Supabase Dashboard
  select id into v_admin_id
  from auth.users
  where email = 'admin-test@hikaru.jp'
  limit 1;

  if v_admin_id is null then
    raise notice
      '[SEED] Test admin not found in auth.users. '
      'Create admin-test@hikaru.jp in the Supabase Dashboard first.';
    return;
  end if;

  -- Ensure email is verified so the account is usable
  update auth.users
  set email_confirmed_at = coalesce(email_confirmed_at, now())
  where id = v_admin_id;

  -- Upsert into public.users with role = admin
  insert into public.users (id, name, email, role)
  values (v_admin_id, 'Test Admin', 'admin-test@hikaru.jp', 'admin')
  on conflict (id) do update
    set role       = 'admin',
        name       = 'Test Admin',
        updated_at = now();

  -- Ensure notification settings row exists
  insert into public.notification_settings (user_id)
  values (v_admin_id)
  on conflict (user_id) do nothing;

  raise notice '[SEED] Test admin ready: %', v_admin_id;
end $$;

-- ── Sync test customer user ───────────────────────────────────────────────────

do $$
declare
  v_customer_id uuid;
begin
  select id into v_customer_id
  from auth.users
  where email = 'customer-test@hikaru.jp'
  limit 1;

  if v_customer_id is null then
    raise notice
      '[SEED] Test customer not found in auth.users. '
      'Create customer-test@hikaru.jp in the Supabase Dashboard first.';
    return;
  end if;

  update auth.users
  set email_confirmed_at = coalesce(email_confirmed_at, now())
  where id = v_customer_id;

  insert into public.users (id, name, email, role)
  values (v_customer_id, 'Test Customer', 'customer-test@hikaru.jp', 'customer')
  on conflict (id) do update
    set role       = 'customer',
        name       = 'Test Customer',
        updated_at = now();

  insert into public.notification_settings (user_id, email_notifications, order_updates, promotions)
  values (v_customer_id, true, true, false)
  on conflict (user_id) do nothing;

  raise notice '[SEED] Test customer ready: %', v_customer_id;
end $$;

-- =====================================================
-- VERIFICATION SUMMARY
-- =====================================================

select
  u.id,
  u.email,
  u.name,
  u.role,
  u.created_at                                        as profile_created,
  au.email_confirmed_at is not null                   as email_verified,
  au.last_sign_in_at
from public.users u
join auth.users au on au.id = u.id
where u.role = 'admin'
order by u.created_at;


select email,status,created_at
from public.verification_logs
where email='zaidankhoir4@gmail.com';