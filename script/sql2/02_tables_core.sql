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