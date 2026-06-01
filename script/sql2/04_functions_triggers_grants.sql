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