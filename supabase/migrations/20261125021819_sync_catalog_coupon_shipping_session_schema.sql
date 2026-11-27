-- Synchronize catalog, coupon, shipping, and user session schema
-- with script/database/01_schema_indexes.sql and 03_rls_grants.sql.

-- =====================================================
-- SECTION 1: TABLES
-- =====================================================

create table if not exists public.categories (
  id          uuid        primary key default gen_random_uuid(),
  name        text        unique not null,
  slug        text        unique not null,
  description text,
  image_url   text,
  sort_order  integer     not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.coupons (
  id              uuid        primary key default gen_random_uuid(),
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

create table if not exists public.shipping_methods (
  id              uuid        primary key default gen_random_uuid(),
  name            text        unique not null,
  code            text        unique not null,
  description     text,
  base_cost       numeric     not null default 0,
  estimated_days  integer,
  is_active       boolean     not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table if not exists public.user_sessions (
  id             uuid        primary key default gen_random_uuid(),
  user_id        uuid        not null references public.users(id) on delete cascade,
  session_token  text        unique not null,
  ip_address     text,
  user_agent     text,
  last_activity  timestamptz not null default now(),
  expires_at     timestamptz not null,
  created_at     timestamptz not null default now()
);

create table if not exists public.coupon_usage (
  id               uuid        primary key default gen_random_uuid(),
  coupon_id        uuid        not null references public.coupons(id) on delete cascade,
  user_id          uuid        not null references public.users(id) on delete cascade,
  order_id         uuid        not null references public.orders(id) on delete cascade,
  discount_amount  numeric     not null,
  used_at          timestamptz not null default now()
);

-- =====================================================
-- SECTION 2: INDEXES
-- =====================================================

create index if not exists idx_categories_slug
  on public.categories(slug);

create index if not exists idx_coupons_code
  on public.coupons(code);

create index if not exists idx_coupons_status
  on public.coupons(status);

create index if not exists idx_coupons_valid_until
  on public.coupons(valid_until);

create index if not exists idx_coupon_usage_coupon_id
  on public.coupon_usage(coupon_id);

create index if not exists idx_coupon_usage_user_id
  on public.coupon_usage(user_id);

create index if not exists idx_coupon_usage_order_id
  on public.coupon_usage(order_id);

create index if not exists idx_user_sessions_user_id
  on public.user_sessions(user_id);

create index if not exists idx_user_sessions_token
  on public.user_sessions(session_token);

create index if not exists idx_user_sessions_expires
  on public.user_sessions(expires_at);

-- =====================================================
-- SECTION 3: DEFAULT DENY AND ROW LEVEL SECURITY
-- =====================================================

revoke all on table
  public.categories,
  public.coupons,
  public.coupon_usage,
  public.shipping_methods,
  public.user_sessions
from public, anon, authenticated, service_role;

alter table public.categories enable row level security;
alter table public.coupons enable row level security;
alter table public.coupon_usage enable row level security;
alter table public.shipping_methods enable row level security;
alter table public.user_sessions enable row level security;

-- =====================================================
-- SECTION 4: CATEGORIES
-- =====================================================

grant select on public.categories
  to anon, authenticated, service_role;

grant insert, update, delete on public.categories
  to authenticated, service_role;

drop policy if exists categories_public_read on public.categories;

create policy categories_public_read
on public.categories for select
to anon, authenticated, service_role
using (true);

drop policy if exists categories_admin_manage on public.categories;

create policy categories_admin_manage
on public.categories for all
to authenticated
using (private.is_admin_safe())
with check (private.is_admin_safe());

drop policy if exists service_role_categories on public.categories;

create policy service_role_categories
on public.categories for all
to service_role
using (true)
with check (true);

-- =====================================================
-- SECTION 5: COUPONS
-- =====================================================

grant select on public.coupons
  to anon, authenticated;

grant all on public.coupons
  to service_role;

drop policy if exists coupons_public_read on public.coupons;

create policy coupons_public_read
on public.coupons for select
to anon, authenticated
using (status = 'active');

drop policy if exists coupons_admin_manage on public.coupons;

create policy coupons_admin_manage
on public.coupons for all
to authenticated
using (private.is_admin_safe())
with check (private.is_admin_safe());

drop policy if exists service_role_coupons on public.coupons;

create policy service_role_coupons
on public.coupons for all
to service_role
using (true)
with check (true);

-- =====================================================
-- SECTION 6: COUPON USAGE
-- =====================================================

grant select, insert on public.coupon_usage
  to authenticated;

grant all on public.coupon_usage
  to service_role;

drop policy if exists coupon_usage_owner on public.coupon_usage;

create policy coupon_usage_owner
on public.coupon_usage for all
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists service_role_coupon_usage on public.coupon_usage;

create policy service_role_coupon_usage
on public.coupon_usage for all
to service_role
using (true)
with check (true);

-- =====================================================
-- SECTION 7: SHIPPING METHODS
-- =====================================================

grant select on public.shipping_methods
  to anon, authenticated;

grant all on public.shipping_methods
  to service_role;

drop policy if exists shipping_methods_public_read on public.shipping_methods;

create policy shipping_methods_public_read
on public.shipping_methods for select
to anon, authenticated
using (is_active);

drop policy if exists shipping_methods_admin_manage on public.shipping_methods;

create policy shipping_methods_admin_manage
on public.shipping_methods for all
to authenticated
using (private.is_admin_safe())
with check (private.is_admin_safe());

drop policy if exists service_role_shipping on public.shipping_methods;

create policy service_role_shipping
on public.shipping_methods for all
to service_role
using (true)
with check (true);

-- =====================================================
-- SECTION 8: USER SESSIONS
-- =====================================================

grant select, insert, update, delete on public.user_sessions
  to authenticated, service_role;

drop policy if exists user_sessions_owner_all on public.user_sessions;

create policy user_sessions_owner_all
on public.user_sessions for all
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists service_role_sessions on public.user_sessions;

create policy service_role_sessions
on public.user_sessions for all
to service_role
using (true)
with check (true);