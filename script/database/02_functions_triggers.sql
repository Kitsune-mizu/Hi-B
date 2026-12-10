-- Hikaru Bouken – FUNCTIONS AND TRIGGERS
-- Canonical baseline derived from:
--   supabase/migrations/20261119090300_trusted_functions_and_triggers.sql
--   plus legacy helper/validation functions from original script.
--
-- Security corrections applied throughout:
--   • search_path changed from 'public' to 'pg_catalog, pg_temp' on every
--     SECURITY DEFINER function (prevents search-path injection attacks).
--   • private.guard_user_role() added to close role-escalation gap.
--   • public.provision_user() added; required by app via .rpc().
--   • saved_payment_methods view + write trigger added.
--   • Per-table updated_at triggers created matching migration patterns.
--   • Atomic checkout is cleanly isolated in 04_atomic_checkout.sql.
--
-- NOTE on private.handle_new_user():
--   The migration (090300) deliberately does NOT install an on_auth_user_created
--   trigger because the app's signup action explicitly inserts public.users after
--   auth.users is created. Installing the trigger here would break that flow with
--   a primary-key conflict. The function is kept for reference but its trigger is
--   NOT created. If you switch to trigger-based signup, uncomment the trigger block
--   below AND remove the explicit insert from the signup action.

-- =====================================================
-- SECTION 1 – ADMIN / VALIDATION HELPER FUNCTIONS
-- =====================================================

-- ── Admin role checks ────────────────────────────────────────────────────────
-- NOTE: search_path uses pg_catalog, pg_temp (not 'public') throughout.
-- Public schema tables are accessed with explicit public. prefix.

-- Primary admin check used by RLS policies and other helpers.
-- Migration canonical form: direct query, stable, no dependency on other private fn.
create or replace function private.is_admin_safe()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, pg_temp
as $$
  select exists (
    select 1
    from public.users as u
    where u.id = auth.uid()
      and u.role = 'admin'
  );
$$;

-- Alias: kept for backward-compatibility with existing RLS policies.
-- Delegates to is_admin_safe() so there is a single source of truth.
create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, pg_temp
as $$
  select private.is_admin_safe();
$$;

-- Alias: kept for backward-compatibility.
create or replace function private.can_access_admin()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, pg_temp
as $$
  select auth.uid() is not null and private.is_admin_safe();
$$;

-- ── Validation helpers ───────────────────────────────────────────────────────
-- Drop first to allow parameter renames (CREATE OR REPLACE does not permit it).
drop function if exists private.validate_email(text);
drop function if exists private.validate_phone(text);
drop function if exists private.validate_slug(text);
drop function if exists private.validate_price(numeric);
drop function if exists private.validate_stock(integer);
drop function if exists private.validate_rating(integer);

-- validate_price: matches migration (immutable, NaN-safe, no upper cap).
create or replace function private.validate_price(p_price numeric)
returns boolean
language sql
immutable
set search_path = pg_catalog, pg_temp
as $$
  select p_price is not null
     and p_price <> 'NaN'::numeric
     and p_price >= 0;
$$;

-- validate_stock: matches migration (immutable, null-safe, no upper cap).
create or replace function private.validate_stock(p_stock integer)
returns boolean
language sql
immutable
set search_path = pg_catalog, pg_temp
as $$
  select p_stock is not null and p_stock >= 0;
$$;

-- validate_email: stable, used by validate_user_data trigger.
create or replace function private.validate_email(p_email text)
returns boolean
language sql
immutable
set search_path = pg_catalog, pg_temp
as $$
  select p_email ~ '^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$';
$$;

-- validate_phone: null means no phone supplied → passes.
create or replace function private.validate_phone(p_phone text)
returns boolean
language sql
immutable
set search_path = pg_catalog, pg_temp
as $$
  select p_phone is null or p_phone ~ '^\+?[1-9]\d{1,14}$';
$$;

-- validate_slug: lowercase alphanumeric + hyphens, 3–100 chars.
create or replace function private.validate_slug(p_slug text)
returns boolean
language sql
immutable
set search_path = pg_catalog, pg_temp
as $$
  select p_slug ~ '^[a-z0-9\-]+$' and length(p_slug) between 3 and 100;
$$;

-- validate_rating: 1–5 inclusive.
create or replace function private.validate_rating(p_rating integer)
returns boolean
language sql
immutable
set search_path = pg_catalog, pg_temp
as $$
  select p_rating between 1 and 5;
$$;

-- =====================================================
-- SECTION 2 – ROLE MANAGEMENT FUNCTIONS
-- =====================================================

drop function if exists private.validate_role_assignment(uuid, text);
create or replace function private.validate_role_assignment(
  p_target_user_id uuid,
  p_new_role        text
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, pg_temp
as $$
declare
  v_current_role text;
  v_admin_count  integer;
begin
  if not private.is_admin_safe() then
    raise exception 'Permission denied: admin access required';
  end if;

  if p_new_role not in ('customer', 'admin') then
    raise exception 'Invalid role: %', p_new_role;
  end if;

  select role into v_current_role from public.users where id = p_target_user_id;
  if v_current_role is null then
    raise exception 'User not found';
  end if;

  -- Prevent demoting the last admin.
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
set search_path = pg_catalog, pg_temp
as $$
begin
  insert into public.admin_audit_log (
    admin_id, action, target_user_id, target_resource_type,
    target_resource_id, old_values, new_values
  ) values (
    auth.uid(), p_action, p_target_user_id, p_target_resource_type,
    p_target_resource_id::text::uuid, p_old_values, p_new_values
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
set search_path = pg_catalog, pg_temp
as $$
declare
  v_old_role text;
begin
  if not private.is_admin_safe() then
    raise exception 'Permission denied: admin access required';
  end if;

  select role into v_old_role from public.users where id = p_target_user_id;
  if v_old_role is null then raise exception 'User not found'; end if;
  if v_old_role = 'admin' then return false; end if;

  perform set_config('hibi.role_change_authorized', 'on', true);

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
set search_path = pg_catalog, pg_temp
as $$
declare
  v_old_role    text;
  v_admin_count integer;
begin
  if not private.is_admin_safe() then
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

  perform set_config('hibi.role_change_authorized', 'on', true);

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
set search_path = pg_catalog, pg_temp
as $$
declare
  v_old_role text;
begin
  perform private.validate_role_assignment(p_target_user_id, p_new_role);

  select role into v_old_role from public.users where id = p_target_user_id;
  if v_old_role = p_new_role then return false; end if;

  perform set_config('hibi.role_change_authorized', 'on', true);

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

-- =====================================================
-- SECTION 3 – TRIGGER FUNCTIONS
-- =====================================================

-- ── updated_at handler ────────────────────────────────────────────────────────
-- Named set_updated_at to match migration (handle_updated_at alias kept below).
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = pg_catalog, pg_temp
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Backward-compat alias used by any existing DO-loop or external reference.
create or replace function private.handle_updated_at()
returns trigger
language plpgsql
set search_path = pg_catalog, pg_temp
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ── Role guard ────────────────────────────────────────────────────────────────
-- ADDED (was missing from script). Prevents row-level role escalation.
-- Uses a session-local GUC set by trusted provisioning functions.
create or replace function private.guard_user_role()
returns trigger
language plpgsql
set search_path = pg_catalog, pg_temp
as $$
declare
  v_role_change_authorized boolean :=
    coalesce(
      current_setting('hibi.role_change_authorized', true) = 'on',
      false
    );
begin
  if tg_op = 'INSERT' then
    if not v_role_change_authorized then
      new.role := 'customer';
    end if;
    return new;
  end if;

  if new.role is distinct from old.role and not v_role_change_authorized then
    raise exception using
      errcode = '42501',
      message = 'Role changes require the trusted provisioning function';
  end if;

  return new;
end;
$$;

-- ── New-user handler ──────────────────────────────────────────────────────────
-- RETAINED for reference.
-- WARNING: do NOT install the on_auth_user_created trigger when the app's
-- signup action inserts public.users directly (it will fail with a PK conflict).
-- See header comment. Uncomment the trigger block below only if you switch to
-- a fully trigger-driven signup flow AND remove the explicit insert from the app.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, pg_temp
as $$
begin
  insert into public.users (id, name, email, role)
  values (
    new.id,
    coalesce(trim(new.raw_user_meta_data ->> 'name'), split_part(new.email, '@', 1)),
    new.email,
    'customer'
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

-- -- Uncomment ONLY if switching to trigger-based signup:
-- drop trigger if exists on_auth_user_created on auth.users;
-- create trigger on_auth_user_created
--   after insert on auth.users
--   for each row execute function private.handle_new_user();

-- ── Validation trigger functions ──────────────────────────────────────────────

create or replace function private.validate_product_data()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, pg_temp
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
set search_path = pg_catalog, pg_temp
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
set search_path = pg_catalog, pg_temp
as $$
begin
  if not private.validate_price(new.total_price) then
    raise exception 'Invalid order total price: %', new.total_price;
  end if;
  if new.payment_method not in ('card', 'cod') then
    raise exception 'Invalid payment method: %', new.payment_method;
  end if;
  if new.shipping_method not in ('standard', 'express') then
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
set search_path = pg_catalog, pg_temp
as $$
begin
  if not private.validate_rating(new.rating) then
    raise exception 'Invalid review rating: %', new.rating;
  end if;

  if tg_op = 'INSERT' then
    if new.order_id is null then
      raise exception 'A delivered order is required to submit a review';
    end if;

    if not exists (
      select 1
      from public.orders as o
      join public.order_items as oi on oi.order_id = o.id
      where o.id = new.order_id
        and o.user_id = new.user_id
        and o.status = 'delivered'
        and oi.product_id = new.product_id
    ) then
      raise exception 'You can only review products from your delivered orders';
    end if;
  elsif tg_op = 'UPDATE' then
    if new.user_id is distinct from old.user_id
       or new.product_id is distinct from old.product_id
       or new.order_id is distinct from old.order_id then
      raise exception 'Review ownership and order reference cannot be modified';
    end if;

    if now() > old.created_at + interval '24 hours' then
      raise exception 'Reviews can only be edited within 24 hours of submission';
    end if;
  end if;

  return new;
end;
$$;

-- ── Payment-methods view write handler ────────────────────────────────────────
-- ADDED (was missing from script). Exact match to migration 090300.
create or replace function private.write_saved_payment_methods_view()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, pg_temp
as $$
declare
  v_method public.payment_methods%rowtype;
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'Authentication required';
  end if;

  if tg_op = 'INSERT' then
    if new.user_id is distinct from auth.uid() then
      raise exception using errcode = '42501', message = 'Cannot create another user payment method';
    end if;

    if new.method_type is null
       or new.card_number is null
       or length(new.card_number) <> 19
       or left(new.card_number, 15) <> '****-****-****-'
       or right(new.card_number, 4) !~ '^[0-9]{4}$' then
      raise exception using
        errcode = '22023',
        message = 'Only a masked card number ending in four digits may be stored';
    end if;

    insert into public.payment_methods (
      user_id,
      method_type,
      card_last_four,
      card_holder_name,
      card_type,
      expiry_month,
      expiry_year,
      is_default,
      is_active
    )
    values (
      auth.uid(),
      new.method_type,
      right(new.card_number, 4),
      coalesce(new.card_holder_name, new.card_holder),
      coalesce(new.card_type, new.card_brand),
      new.expiry_month,
      new.expiry_year,
      coalesce(new.is_default, false),
      coalesce(new.is_active, true)
    )
    returning * into v_method;

    new.id := v_method.id;
    new.user_id := v_method.user_id;
    new.card_number := v_method.card_number;
    new.card_holder := v_method.card_holder;
    new.card_brand := v_method.card_brand;
    new.expiry_date := v_method.expiry_date;
    new.card_holder_name := v_method.card_holder_name;
    new.card_type := v_method.card_type;
    new.expiry_month := v_method.expiry_month;
    new.expiry_year := v_method.expiry_year;
    new.is_default := v_method.is_default;
    new.is_active := v_method.is_active;
    new.created_at := v_method.created_at;
    new.updated_at := v_method.updated_at;
    return new;

  elsif tg_op = 'UPDATE' then
    -- Only is_default and is_active may be mutated; card data is immutable.
    if old.user_id is distinct from auth.uid()
       or new.user_id is distinct from old.user_id
       or new.method_type is distinct from old.method_type
       or new.card_number is distinct from old.card_number
       or new.card_holder is distinct from old.card_holder
       or new.card_brand is distinct from old.card_brand
       or new.expiry_date is distinct from old.expiry_date
       or new.card_holder_name is distinct from old.card_holder_name
       or new.card_type is distinct from old.card_type
       or new.expiry_month is distinct from old.expiry_month
       or new.expiry_year is distinct from old.expiry_year then
      raise exception using
        errcode = '42501',
        message = 'Only default and active state may be updated';
    end if;

    update public.payment_methods
       set is_default = new.is_default,
           is_active = new.is_active
     where id = old.id
       and user_id = auth.uid()
     returning * into v_method;

    if not found then
      raise exception using errcode = 'P0002', message = 'Payment method not found';
    end if;

    new.id := v_method.id;
    new.card_number := v_method.card_number;
    new.card_holder := v_method.card_holder;
    new.card_brand := v_method.card_brand;
    new.expiry_date := v_method.expiry_date;
    new.card_holder_name := v_method.card_holder_name;
    new.card_type := v_method.card_type;
    new.expiry_month := v_method.expiry_month;
    new.expiry_year := v_method.expiry_year;
    new.is_default := v_method.is_default;
    new.is_active := v_method.is_active;
    new.created_at := v_method.created_at;
    new.updated_at := v_method.updated_at;
    return new;

  elsif tg_op = 'DELETE' then
    if old.user_id is distinct from auth.uid() then
      raise exception using errcode = '42501', message = 'Cannot delete another user payment method';
    end if;

    delete from public.payment_methods
     where id = old.id
       and user_id = auth.uid();
    return old;
  end if;

  raise exception 'Unsupported saved payment method operation';
end;
$$;

-- =====================================================
-- SECTION 4 – TRIGGERS
-- =====================================================

-- ── Role guard on users ──────────────────────────────────────────────────────
-- ADDED (was missing from script). Must precede any updated_at trigger.
drop trigger if exists users_guard_role on public.users;
create trigger users_guard_role
before insert or update of role on public.users
for each row execute function private.guard_user_role();

-- ── updated_at triggers ──────────────────────────────────────────────────────
-- Individual triggers matching migration 090300 exactly.
-- These replace the old DO-loop approach. The loop would have created triggers
-- named trg_<table>_updated_at; using the same names here avoids duplication.
-- Note: drop + create is idempotent.

drop trigger if exists trg_users_updated_at on public.users;
create trigger trg_users_updated_at
before update on public.users
for each row execute function private.set_updated_at();

drop trigger if exists trg_products_updated_at on public.products;
create trigger trg_products_updated_at
before update on public.products
for each row execute function private.set_updated_at();

drop trigger if exists trg_cart_updated_at on public.cart;
create trigger trg_cart_updated_at
before update on public.cart
for each row execute function private.set_updated_at();

drop trigger if exists trg_orders_updated_at on public.orders;
create trigger trg_orders_updated_at
before update on public.orders
for each row execute function private.set_updated_at();

drop trigger if exists trg_user_profile_entries_updated_at on public.user_profile_entries;
create trigger trg_user_profile_entries_updated_at
before update on public.user_profile_entries
for each row execute function private.set_updated_at();

drop trigger if exists trg_reviews_updated_at on public.reviews;
create trigger trg_reviews_updated_at
before update on public.reviews
for each row execute function private.set_updated_at();

drop trigger if exists trg_payment_methods_updated_at on public.payment_methods;
create trigger trg_payment_methods_updated_at
before update on public.payment_methods
for each row execute function private.set_updated_at();

drop trigger if exists trg_notification_settings_updated_at on public.notification_settings;
create trigger trg_notification_settings_updated_at
before update on public.notification_settings
for each row execute function private.set_updated_at();

-- Drop the legacy migration trigger names in case they were applied before.
-- (090300 used *_set_updated_at names; script now uses trg_*_updated_at names.)
drop trigger if exists users_set_updated_at on public.users;
drop trigger if exists products_set_updated_at on public.products;
drop trigger if exists cart_set_updated_at on public.cart;
drop trigger if exists orders_set_updated_at on public.orders;
drop trigger if exists user_profile_entries_set_updated_at on public.user_profile_entries;
drop trigger if exists reviews_set_updated_at on public.reviews;
drop trigger if exists payment_methods_set_updated_at on public.payment_methods;
drop trigger if exists notification_settings_set_updated_at on public.notification_settings;

-- ── Validation triggers ───────────────────────────────────────────────────────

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

create or replace function private.notify_review_on_order_delivered()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, pg_temp
as $$
begin
  if new.user_id is null then
    return new;
  end if;

  if coalesce(
    (select ns.app_order_delivered from public.notification_settings as ns where ns.user_id = new.user_id),
    true
  ) = false then
    return new;
  end if;

  insert into public.notifications (
    user_id,
    title,
    message,
    link,
    category,
    priority,
    type,
    metadata
  )
  select distinct
    new.user_id,
    'Package Delivered - Rate Your Item',
    format(
      'Your order #%s has been delivered! Tap to rate and review %s.',
      new.order_number,
      p.name
    ),
    format('/products/%s#reviews', p.slug),
    'orders',
    'normal',
    'review_reminder',
    jsonb_build_object(
      'order_id', new.id,
      'order_number', new.order_number,
      'product_id', p.id,
      'product_slug', p.slug
    )
  from public.order_items as oi
  join public.products as p on p.id = oi.product_id
  where oi.order_id = new.id
    and not exists (
      select 1
      from public.reviews as r
      where r.user_id = new.user_id
        and r.order_id = new.id
        and r.product_id = p.id
    );

  return new;
end;
$$;

drop trigger if exists trg_notify_review_on_order_delivered on public.orders;
create trigger trg_notify_review_on_order_delivered
  after update of status on public.orders
  for each row
  when (old.status is distinct from new.status and new.status = 'delivered')
  execute function private.notify_review_on_order_delivered();
-- =====================================================
-- SECTION 5 – VIEW: saved_payment_methods
-- =====================================================
-- ADDED (was missing from script). Exact match to migration 090300.
-- security_invoker = true: view runs under the querying user's permissions
-- (combined with RLS on public.payment_methods, this ensures row-level isolation).

drop view if exists public.saved_payment_methods;
create view public.saved_payment_methods
with (security_invoker = true)
as
select
  id,
  user_id,
  method_type,
  card_number,
  card_holder,
  card_brand,
  expiry_date,
  card_holder_name,
  card_type,
  expiry_month,
  expiry_year,
  is_default,
  is_active,
  created_at,
  updated_at
from public.payment_methods;

-- Write-through trigger on the view.
drop trigger if exists saved_payment_methods_write on public.saved_payment_methods;
create trigger saved_payment_methods_write
instead of insert or update or delete on public.saved_payment_methods
for each row execute function private.write_saved_payment_methods_view();

-- =====================================================
-- SECTION 6 – UTILITY / APPLICATION-FACING FUNCTIONS
-- =====================================================

-- ── Trusted user provisioning ─────────────────────────────────────────────────
-- ADDED (was missing from script). Called by app via .rpc('provision_user').
-- Only callable by service_role; sets GUC to authorize role assignment.
create or replace function public.provision_user(
  p_user_id uuid,
  p_name text,
  p_role text
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, pg_temp
as $$
declare
  v_email text;
begin
  if auth.role() is not null and auth.role() <> 'service_role' then
    raise exception using
      errcode = '42501',
      message = 'Trusted provisioning access required';
  end if;

  if p_user_id is null
     or p_role is null
     or p_role not in ('customer', 'admin') then
    raise exception using
      errcode = '22023',
      message = 'A valid user id and role are required';
  end if;

  select au.email
    into v_email
    from auth.users as au
   where au.id = p_user_id;

  if not found or v_email is null then
    raise exception using
      errcode = 'P0002',
      message = 'Auth user with an email address was not found';
  end if;

  perform set_config('hibi.role_change_authorized', 'on', true);

  insert into public.users (id, name, email, role)
  values (p_user_id, nullif(btrim(p_name), ''), lower(v_email), p_role)
  on conflict (id) do update
    set name = excluded.name,
        email = excluded.email,
        role = excluded.role,
        updated_at = now();

  insert into public.notification_settings (user_id)
  values (p_user_id)
  on conflict (user_id) do nothing;

  insert into public.admin_audit_log (
    admin_id,
    action,
    target_resource_type,
    target_resource_id,
    target_user_id,
    new_values
  )
  values (
    auth.uid(),
    'trusted_user_provisioned',
    'user',
    p_user_id::text,
    p_user_id,
    jsonb_build_object('role', p_role)
  );

  return p_user_id;
end;
$$;

-- ── Admin utility functions ───────────────────────────────────────────────────

-- List all admin users (service_role only via RLS).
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
set search_path = pg_catalog, pg_temp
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

-- Return permissions set for a given user.
drop function if exists private.get_user_permissions(uuid);
create or replace function private.get_user_permissions(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, pg_temp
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

-- Full-text product search with filtering.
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
set search_path = pg_catalog, pg_temp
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
-- SECTION 7 – GRANTS AND REVOCATIONS
-- =====================================================
-- Matches migration 090300 + 090500 grant/revoke blocks.

-- Internal trigger functions: no external callers.
revoke all on function private.guard_user_role() from public, anon, authenticated, service_role;
revoke all on function private.set_updated_at() from public, anon, authenticated, service_role;
revoke all on function private.handle_updated_at() from public, anon, authenticated, service_role;
revoke all on function private.write_saved_payment_methods_view() from public, anon, authenticated, service_role;

-- Pure helpers used only within other SECURITY DEFINER functions.
revoke all on function private.validate_price(numeric) from public, anon, authenticated, service_role;
revoke all on function private.validate_stock(integer) from public, anon, authenticated, service_role;

-- is_admin_safe: used by RLS policies; authenticated and service_role need EXECUTE.
revoke all on function private.is_admin_safe() from public, anon;
grant execute on function private.is_admin_safe() to authenticated, service_role;

-- provision_user: service_role only (called from server-side app code).
revoke all on function public.provision_user(uuid, text, text) from public, anon, authenticated;
grant execute on function public.provision_user(uuid, text, text) to service_role;
-- Additional least-privilege EXECUTE hardening (2026-11-26).

-- Validation helpers: internal use only.
revoke all on function private.validate_email(text)
  from public, anon, authenticated, service_role;
revoke all on function private.validate_phone(text)
  from public, anon, authenticated, service_role;
revoke all on function private.validate_slug(text)
  from public, anon, authenticated, service_role;
revoke all on function private.validate_rating(integer)
  from public, anon, authenticated, service_role;

-- Trigger entrypoints: direct execution is unnecessary.
revoke all on function private.validate_product_data()
  from public, anon, authenticated, service_role;
revoke all on function private.validate_user_data()
  from public, anon, authenticated, service_role;
revoke all on function private.validate_order_data()
  from public, anon, authenticated, service_role;
revoke all on function private.validate_review_data()
  from public, anon, authenticated, service_role;
revoke all on function private.notify_review_on_order_delivered()
  from public, anon, authenticated, service_role;

-- Administrative and legacy helpers: no direct API-role callers.
revoke all on function private.is_admin()
  from public, anon, authenticated, service_role;
revoke all on function private.can_access_admin()
  from public, anon, authenticated, service_role;
revoke all on function private.validate_role_assignment(uuid, text)
  from public, anon, authenticated, service_role;
revoke all on function private.assign_user_role(uuid, text, text)
  from public, anon, authenticated, service_role;
revoke all on function private.promote_to_admin(uuid, text)
  from public, anon, authenticated, service_role;
revoke all on function private.demote_from_admin(uuid, text)
  from public, anon, authenticated, service_role;
revoke all on function private.log_admin_action(text, uuid, text, uuid, jsonb, jsonb)
  from public, anon, authenticated, service_role;

revoke all on function private.handle_new_user()
  from public, anon, authenticated, service_role;
revoke all on function private.get_admin_users()
  from public, anon, authenticated, service_role;
revoke all on function private.get_user_permissions(uuid)
  from public, anon, authenticated, service_role;
revoke all on function private.search_products(text, text, text, numeric, numeric, boolean, integer, integer)
  from public, anon, authenticated, service_role;

-- =====================================================
-- PUBLIC REVIEW AUTHORS (SAFE PUBLIC NAME ACCESS)
-- =====================================================

create or replace function private.get_public_review_authors()
returns table (id uuid, name text)
language sql
stable
security definer
set search_path = pg_catalog, pg_temp
as $function$
  select u.id, u.name
  from public.users as u
  where exists (
    select 1 from public.reviews as r
    where r.user_id = u.id and r.is_anonymous = false
  );
$function$;

alter function private.get_public_review_authors() owner to postgres;
revoke all on function private.get_public_review_authors()
  from public, anon, authenticated, service_role;
grant usage on schema private to anon, authenticated;
grant execute on function private.get_public_review_authors() to anon, authenticated;

create or replace view public.review_authors
with (security_invoker = true, security_barrier = true)
as
select authors.id, authors.name
from private.get_public_review_authors() as authors;

alter view public.review_authors owner to postgres;

comment on view public.review_authors is
'Public-safe view exposing only ID and name of users with non-anonymous reviews; source access is mediated by a restricted private function.';

-- =====================================================
-- AUTH USER PROFILE CREATION TRIGGER
-- =====================================================
-- The application creates public.users and notification_settings
-- directly after signup. Do not install the auth.users trigger.
drop trigger if exists on_auth_user_created on auth.users;

-- Intentionally not installed.
-- The application creates public.users and notification_settings
-- directly in app/actions/auth-actions.ts after signup.
-- private.handle_new_user() is retained for future reference.

-- =====================================================
-- LEGACY ADDRESS MIRROR (TRANSACTIONAL COMPATIBILITY)
-- =====================================================
create or replace function private.sync_legacy_primary_address()
returns boolean
language plpgsql
set search_path = pg_catalog, public
as $function$
declare
  v_user_id uuid := auth.uid();
  v_entry_value text;
  v_payload jsonb;
  v_address text;
begin
  if v_user_id is null then raise exception 'AUTH_REQUIRED'; end if;

  select entry_value into v_entry_value
  from public.user_profile_entries
  where user_id = v_user_id
    and entry_type = 'address'
    and is_primary = true
  order by created_at asc, id asc
  limit 1;

  if v_entry_value is null then
    update public.users
    set address = null, country = null, province = null, city = null,
        district = null, subdistrict = null, street = null, postal_code = null
    where id = v_user_id;
    return found;
  end if;

  begin
    v_payload := v_entry_value::jsonb;
    if jsonb_typeof(v_payload) <> 'object' then
      v_payload := jsonb_build_object('street', v_entry_value);
    end if;
  exception when others then
    v_payload := jsonb_build_object('street', v_entry_value);
  end;

  v_address := nullif(concat_ws(
    chr(10),
    nullif(trim(coalesce(v_payload ->> 'street', '')), ''),
    nullif(concat_ws(', ',
      nullif(trim(coalesce(v_payload ->> 'subdistrict', '')), ''),
      nullif(trim(coalesce(v_payload ->> 'district', '')), '')
    ), ''),
    nullif(concat_ws(', ',
      nullif(trim(coalesce(v_payload ->> 'city', '')), ''),
      nullif(trim(coalesce(v_payload ->> 'province', '')), '')
    ), ''),
    nullif(concat_ws(' ',
      nullif(trim(coalesce(v_payload ->> 'postalCode', '')), ''),
      nullif(trim(coalesce(v_payload ->> 'country', '')), '')
    ), '')
  ), '');

  update public.users
  set
    address = v_address,
    country = nullif(trim(coalesce(v_payload ->> 'country', '')), ''),
    province = nullif(trim(coalesce(v_payload ->> 'province', '')), ''),
    city = nullif(trim(coalesce(v_payload ->> 'city', '')), ''),
    district = nullif(trim(coalesce(v_payload ->> 'district', '')), ''),
    subdistrict = nullif(trim(coalesce(v_payload ->> 'subdistrict', '')), ''),
    street = nullif(trim(coalesce(v_payload ->> 'street', '')), ''),
    postal_code = nullif(trim(coalesce(v_payload ->> 'postalCode', '')), '')
  where id = v_user_id;

  return found;
end;
$function$;

revoke all on function private.sync_legacy_primary_address()
  from public, anon, authenticated;
grant execute on function private.sync_legacy_primary_address()
  to authenticated;

-- =====================================================
-- ATOMIC CUSTOMER PROFILE ADDRESS OPERATIONS
-- =====================================================

create or replace function public.save_profile_address(
  p_address_id uuid,
  p_entry_value text,
  p_label text,
  p_is_primary boolean
)
returns uuid
language plpgsql
set search_path = pg_catalog, public
as $function$
declare
  v_user_id uuid := auth.uid();
  v_address_id uuid;
  v_make_primary boolean;
begin
  if v_user_id is null then raise exception 'AUTH_REQUIRED'; end if;
  if p_entry_value is null or length(p_entry_value) = 0 or length(p_entry_value) > 4000 then
    raise exception 'INVALID_ADDRESS_VALUE';
  end if;
  if p_label is not null and length(p_label) > 40 then raise exception 'INVALID_ADDRESS_LABEL'; end if;

  perform pg_advisory_xact_lock(hashtextextended(v_user_id::text || ':profile-address', 0));

  if p_address_id is null then
    insert into public.user_profile_entries (user_id, entry_type, entry_value, label, is_primary)
    values (v_user_id, 'address', p_entry_value, nullif(trim(p_label), ''), false)
    returning id into v_address_id;
  else
    update public.user_profile_entries
    set entry_value = p_entry_value, label = nullif(trim(p_label), ''),
        is_primary = false, updated_at = now()
    where id = p_address_id and user_id = v_user_id and entry_type = 'address'
    returning id into v_address_id;
    if v_address_id is null then raise exception 'ADDRESS_NOT_FOUND'; end if;
  end if;

  v_make_primary := coalesce(p_is_primary, false) or not exists (
    select 1 from public.user_profile_entries
    where user_id = v_user_id and entry_type = 'address'
      and is_primary = true and id <> v_address_id
  );

  if v_make_primary then
    update public.user_profile_entries
    set is_primary = false, updated_at = now()
    where user_id = v_user_id and entry_type = 'address'
      and is_primary = true and id <> v_address_id;

    update public.user_profile_entries
    set is_primary = true, updated_at = now()
    where id = v_address_id and user_id = v_user_id and entry_type = 'address';
  end if;

  perform private.sync_legacy_primary_address();
  return v_address_id;
end;
$function$;

create or replace function public.set_primary_profile_address(p_address_id uuid)
returns boolean
language plpgsql
set search_path = pg_catalog, public
as $function$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then raise exception 'AUTH_REQUIRED'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_user_id::text || ':profile-address', 0));

  if not exists (
    select 1 from public.user_profile_entries
    where id = p_address_id and user_id = v_user_id and entry_type = 'address'
  ) then raise exception 'ADDRESS_NOT_FOUND'; end if;

  update public.user_profile_entries
  set is_primary = false, updated_at = now()
  where user_id = v_user_id and entry_type = 'address'
    and is_primary = true and id <> p_address_id;

  update public.user_profile_entries
  set is_primary = true, updated_at = now()
  where id = p_address_id and user_id = v_user_id and entry_type = 'address';
  perform private.sync_legacy_primary_address();
  return true;
end;
$function$;

create or replace function public.delete_profile_address(p_address_id uuid)
returns boolean
language plpgsql
set search_path = pg_catalog, public
as $function$
declare
  v_user_id uuid := auth.uid();
  v_was_primary boolean;
  v_next_address_id uuid;
begin
  if v_user_id is null then raise exception 'AUTH_REQUIRED'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_user_id::text || ':profile-address', 0));

  delete from public.user_profile_entries
  where id = p_address_id and user_id = v_user_id and entry_type = 'address'
  returning is_primary into v_was_primary;
  if not found then raise exception 'ADDRESS_NOT_FOUND'; end if;

  if coalesce(v_was_primary, false) then
    select id into v_next_address_id
    from public.user_profile_entries
    where user_id = v_user_id and entry_type = 'address'
    order by created_at asc, id asc
    limit 1;

    if v_next_address_id is not null then
      update public.user_profile_entries
      set is_primary = true, updated_at = now()
      where id = v_next_address_id and user_id = v_user_id and entry_type = 'address';
    end if;
  end if;
  perform private.sync_legacy_primary_address();
  return true;
end;
$function$;

revoke all on function public.save_profile_address(uuid, text, text, boolean)
  from public, anon, authenticated;
revoke all on function public.set_primary_profile_address(uuid)
  from public, anon, authenticated;
revoke all on function public.delete_profile_address(uuid)
  from public, anon, authenticated;
grant execute on function public.save_profile_address(uuid, text, text, boolean)
  to authenticated;
grant execute on function public.set_primary_profile_address(uuid) to authenticated;
grant execute on function public.delete_profile_address(uuid) to authenticated;

-- =====================================================
-- ATOMIC AUTHENTICATION SECURITY ATTEMPT GATES
-- =====================================================

create or replace function public.record_auth_security_attempt(
  p_user_id uuid,
  p_email text,
  p_scope text,
  p_outcome text,
  p_max_attempts integer,
  p_lockout_minutes integer
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
declare
  v_failure_event text;
  v_success_event text;
  v_lockout_event text;
  v_max_attempts integer := greatest(1, least(coalesce(p_max_attempts, 3), 20));
  v_lockout_minutes integer := greatest(1, least(coalesce(p_lockout_minutes, 30), 1440));
  v_failures integer := 0;
  v_expires_at timestamptz;
  v_event record;
begin
  if p_user_id is null or p_email is null or length(p_email) = 0 then
    raise exception 'INVALID_SECURITY_ATTEMPT_SUBJECT';
  end if;
  if p_outcome not in ('check', 'failed', 'success') then
    raise exception 'INVALID_SECURITY_ATTEMPT_OUTCOME';
  end if;

  if p_scope = 'profile_sensitive_password' then
    v_failure_event := 'profile_sensitive_password_failed';
    v_success_event := 'profile_sensitive_password_success';
    v_lockout_event := 'profile_sensitive_password_lockout';
  elsif p_scope = 'account_delete_verify' then
    v_failure_event := 'account_delete_verify_failed';
    v_success_event := 'account_delete_verify_success';
    v_lockout_event := 'account_delete_verify_lockout';
  else
    raise exception 'INVALID_SECURITY_ATTEMPT_SCOPE';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended(p_user_id::text || ':' || p_scope, 0)
  );

  for v_event in
    select activity_type, metadata
    from public.auth_logs
    where user_id = p_user_id
      and activity_type in (v_failure_event, v_success_event, v_lockout_event)
    order by created_at desc
    limit 30
  loop
    if v_event.activity_type = v_lockout_event then
      begin
        v_expires_at := nullif(v_event.metadata ->> 'expiresAt', '')::timestamptz;
      exception when others then
        v_expires_at := null;
      end;
      if v_expires_at is not null and v_expires_at > now() then
        return jsonb_build_object('status', 'locked', 'lockedUntil', v_expires_at, 'failedAttempts', v_max_attempts);
      end if;
      exit;
    end if;
    if v_event.activity_type = v_success_event then exit; end if;
    if v_event.activity_type = v_failure_event then v_failures := v_failures + 1; end if;
  end loop;

  if p_outcome = 'check' then
    return jsonb_build_object('status', 'ready', 'lockedUntil', null, 'failedAttempts', v_failures);
  end if;

  if p_outcome = 'success' then
    insert into public.auth_logs (user_id, email, activity_type, metadata)
    values (p_user_id, p_email, v_success_event, '{}'::jsonb);
    return jsonb_build_object('status', 'success', 'lockedUntil', null, 'failedAttempts', 0);
  end if;

  insert into public.auth_logs (user_id, email, activity_type, metadata)
  values (p_user_id, p_email, v_failure_event, '{}'::jsonb);
  v_failures := v_failures + 1;

  if v_failures >= v_max_attempts then
    v_expires_at := now() + make_interval(mins => v_lockout_minutes);
    insert into public.auth_logs (user_id, email, activity_type, metadata)
    values (
      p_user_id, p_email, v_lockout_event,
      jsonb_build_object('expiresAt', v_expires_at, 'durationMinutes', v_lockout_minutes)
    );
    return jsonb_build_object('status', 'locked', 'lockedUntil', v_expires_at, 'failedAttempts', v_failures);
  end if;

  return jsonb_build_object('status', 'failed', 'lockedUntil', null, 'failedAttempts', v_failures);
end;
$function$;

alter function public.record_auth_security_attempt(uuid, text, text, text, integer, integer)
  owner to postgres;
revoke all on function public.record_auth_security_attempt(uuid, text, text, text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.record_auth_security_attempt(uuid, text, text, text, integer, integer)
  to service_role;


-- =====================================================
-- PRIVATE PHONE-CHANGE OTP RESERVATIONS
-- =====================================================

create or replace function public.reserve_auth_phone_change(
  p_user_id uuid,
  p_phone_number text,
  p_ttl_minutes integer default 65
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, private
as $function$
declare
  v_ttl_minutes integer := greatest(1, least(coalesce(p_ttl_minutes, 65), 120));
begin
  if p_user_id is null or p_phone_number is null
    or p_phone_number !~ '^\+?[1-9][0-9]{6,14}$'
  then
    raise exception 'INVALID_PHONE_RESERVATION';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended('auth-phone-change:' || p_phone_number, 0)
  );

  delete from private.phone_change_reservations
  where expires_at <= now();

  delete from private.phone_change_reservations
  where user_id = p_user_id;

  begin
    insert into private.phone_change_reservations (
      user_id, phone_number, expires_at
    )
    values (
      p_user_id,
      p_phone_number,
      now() + make_interval(mins => v_ttl_minutes)
    );
  exception when unique_violation then
    return false;
  end;

  return true;
end;
$function$;

create or replace function public.release_auth_phone_change(
  p_user_id uuid,
  p_phone_number text default null
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, private
as $function$
begin
  if p_user_id is null then raise exception 'INVALID_PHONE_RESERVATION_USER'; end if;

  delete from private.phone_change_reservations
  where user_id = p_user_id
    and (p_phone_number is null or phone_number = p_phone_number);

  return found;
end;
$function$;

alter function public.reserve_auth_phone_change(uuid, text, integer) owner to postgres;
alter function public.release_auth_phone_change(uuid, text) owner to postgres;

revoke all on function public.reserve_auth_phone_change(uuid, text, integer)
  from public, anon, authenticated;
revoke all on function public.release_auth_phone_change(uuid, text)
  from public, anon, authenticated;
grant execute on function public.reserve_auth_phone_change(uuid, text, integer)
  to service_role;
grant execute on function public.release_auth_phone_change(uuid, text)
  to service_role;

-- =====================================================
-- INVENTORY ALERTS, ADJUSTMENTS & CATALOG SEARCH
-- =====================================================

drop trigger if exists trg_inventory_alert_settings_updated_at on public.inventory_alert_settings;
create trigger trg_inventory_alert_settings_updated_at
before update on public.inventory_alert_settings
for each row execute function private.set_updated_at();

drop trigger if exists trg_inventory_alert_states_updated_at on public.inventory_alert_states;
create trigger trg_inventory_alert_states_updated_at
before update on public.inventory_alert_states
for each row execute function private.set_updated_at();

drop trigger if exists trg_payment_transactions_updated_at on public.payment_transactions;
create trigger trg_payment_transactions_updated_at
before update on public.payment_transactions
for each row execute function private.set_updated_at();

drop trigger if exists trg_integration_jobs_updated_at on public.integration_jobs;
create trigger trg_integration_jobs_updated_at
before update on public.integration_jobs
for each row execute function private.set_updated_at();

create or replace function private.evaluate_product_stock_alert()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, pg_temp
as $$
declare
  v_low_threshold      integer := 10;
  v_critical_threshold integer := 3;
  v_notify_oos         boolean := true;
  v_prev_state         text;
  v_next_state         text;
  v_admin              record;
  v_message            text;
  v_priority           text;
begin
  select s.low_stock_threshold, s.critical_stock_threshold, s.notify_out_of_stock
    into v_low_threshold, v_critical_threshold, v_notify_oos
    from public.inventory_alert_settings as s
   where s.product_id = new.id
   limit 1;

  if not found then
    select s.low_stock_threshold, s.critical_stock_threshold, s.notify_out_of_stock
      into v_low_threshold, v_critical_threshold, v_notify_oos
      from public.inventory_alert_settings as s
     where s.product_id is null
     limit 1;
  end if;

  v_low_threshold := coalesce(v_low_threshold, 10);
  v_critical_threshold := least(coalesce(v_critical_threshold, 3), v_low_threshold);
  v_notify_oos := coalesce(v_notify_oos, true);

  if new.stock <= 0 then
    v_next_state := 'out_of_stock';
  elsif new.stock <= v_critical_threshold then
    v_next_state := 'critical';
  elsif new.stock < v_low_threshold then
    v_next_state := 'low';
  else
    v_next_state := 'healthy';
  end if;

  select ias.last_alert_state
    into v_prev_state
    from public.inventory_alert_states as ias
   where ias.product_id = new.id
   for update;

  if v_next_state = 'healthy' then
    insert into public.inventory_alert_states (
      product_id, last_alert_state, last_notified_stock, last_notified_at
    )
    values (new.id, 'healthy', null, null)
    on conflict (product_id) do update
      set last_alert_state = 'healthy',
          updated_at = now();
    return new;
  end if;

  if v_prev_state is distinct from v_next_state then
    insert into public.inventory_alert_states (
      product_id, last_alert_state, last_notified_stock, last_notified_at
    )
    values (new.id, v_next_state, new.stock, now())
    on conflict (product_id) do update
      set last_alert_state = excluded.last_alert_state,
          last_notified_stock = excluded.last_notified_stock,
          last_notified_at = excluded.last_notified_at,
          updated_at = now();

    if v_next_state <> 'out_of_stock' or v_notify_oos then
      if v_next_state = 'out_of_stock' then
        v_message := format('在庫切れ / OUT OF STOCK: %s has 0 units remaining.', new.name);
        v_priority := 'high';
      elsif v_next_state = 'critical' then
        v_message := format('危機在庫 / CRITICAL STOCK: %s has only %s units remaining (threshold %s).', new.name, new.stock, v_critical_threshold);
        v_priority := 'high';
      else
        v_message := format('在庫警告 / LOW STOCK: %s has %s units remaining (threshold %s).', new.name, new.stock, v_low_threshold);
        v_priority := 'normal';
      end if;

      for v_admin in
        select u.id
          from public.users as u
         where u.role = 'admin'
      loop
        insert into public.notifications (
          user_id, title, type, category, priority, message, link, metadata, read_status
        )
        values (
          v_admin.id,
          case
            when v_next_state = 'out_of_stock' then 'Out of Stock Alert'
            when v_next_state = 'critical' then 'Critical Stock Alert'
            else 'Low Stock Alert'
          end,
          'low_stock',
          'inventory',
          v_priority,
          v_message,
          format('/admin/products/%s', new.id),
          jsonb_build_object(
            'product_id', new.id,
            'stock', new.stock,
            'alert_state', v_next_state,
            'low_threshold', v_low_threshold,
            'critical_threshold', v_critical_threshold
          ),
          false
        );
      end loop;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_products_stock_alert on public.products;
create trigger trg_products_stock_alert
after insert or update of stock on public.products
for each row execute function private.evaluate_product_stock_alert();

create or replace function private.admin_adjust_product_stock_impl(
  p_product_id uuid,
  p_new_stock integer,
  p_movement_type text,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, pg_temp
as $$
declare
  v_product record;
  v_delta integer;
  v_movement_id uuid;
begin
  if auth.role() <> 'service_role' and not private.is_admin_safe() then
    raise exception using errcode = '42501', message = 'Admin authorization required';
  end if;
  if p_product_id is null then
    raise exception using errcode = '22023', message = 'Product ID is required';
  end if;
  if p_new_stock is null or p_new_stock < 0 then
    raise exception using errcode = '22023', message = 'Stock cannot be negative';
  end if;
  if p_movement_type not in ('manual_adjustment', 'restock', 'initial_stock') then
    raise exception using errcode = '22023', message = 'Invalid inventory movement type';
  end if;
  if p_reason is null or length(btrim(p_reason)) = 0 then
    raise exception using errcode = '22023', message = 'Adjustment reason is required';
  end if;

  select p.id, p.name, p.stock
    into v_product
    from public.products as p
   where p.id = p_product_id
   for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'Product not found';
  end if;

  v_delta := p_new_stock - v_product.stock;
  if v_delta = 0 then
    raise exception using errcode = '22023', message = 'New stock matches current stock';
  end if;

  if p_movement_type = 'restock' and v_delta < 0 then
    raise exception using
      errcode = '22023',
      message = 'Restock cannot reduce stock; use manual adjustment';
  end if;

  update public.products
     set stock = p_new_stock,
         updated_at = now()
   where id = p_product_id;

  insert into public.inventory_movements (
    product_id, quantity_delta, stock_before, stock_after, movement_type, reason, reference_id, actor_id
  )
  values (
    p_product_id, v_delta, v_product.stock, p_new_stock, p_movement_type, btrim(p_reason), null, auth.uid()
  )
  returning id into v_movement_id;

  return jsonb_build_object(
    'movement_id', v_movement_id,
    'product_id', p_product_id,
    'stock_before', v_product.stock,
    'stock_after', p_new_stock,
    'quantity_delta', v_delta
  );
end;
$$;

create or replace function public.admin_adjust_product_stock(
  p_product_id uuid,
  p_new_stock integer,
  p_movement_type text,
  p_reason text
)
returns jsonb
language sql
security invoker
set search_path = pg_catalog, pg_temp
as $function$
  select private.admin_adjust_product_stock_impl(
    p_product_id, p_new_stock, p_movement_type, p_reason
  );
$function$;

create or replace function public.search_catalog_products(
  p_search text default null,
  p_category text default null,
  p_brand text default null,
  p_min_price numeric default null,
  p_max_price numeric default null,
  p_discount text default null,
  p_stock text default null,
  p_sort text default 'relevance',
  p_limit integer default 12,
  p_offset integer default 0
)
returns table (
  id uuid,
  name text,
  slug text,
  brand text,
  category text,
  price numeric,
  discount_price numeric,
  effective_price numeric,
  stock integer,
  image_url text,
  image_urls text[],
  description text,
  tags text[],
  tax_rate numeric,
  payment_methods text[],
  created_at timestamptz,
  updated_at timestamptz,
  relevance_score double precision,
  total_count bigint
)
language plpgsql
stable
security invoker
set search_path = pg_catalog, public, extensions, pg_temp
as $$
declare
  v_search text := nullif(btrim(coalesce(p_search, '')), '');
  v_limit integer := greatest(1, least(coalesce(p_limit, 12), 100));
  v_offset integer := greatest(0, coalesce(p_offset, 0));
  v_sort text := coalesce(nullif(btrim(p_sort), ''), case when v_search is not null then 'relevance' else 'newest' end);
begin
  return query
  with scored as (
    select
      p.id, p.name, p.slug, p.brand, p.category, p.price, p.discount_price,
      case
        when p.discount_price is not null and p.discount_price > 0 and p.discount_price < p.price
          then p.discount_price
        else p.price
      end as effective_price,
      p.stock, p.image_url, p.image_urls, p.description, p.tags, p.tax_rate, p.payment_methods, p.created_at, p.updated_at,
      case
        when v_search is null then 0::double precision
        else (
          (case when lower(p.name) = lower(v_search) then 100.0 else 0.0 end) +
          (case when p.name ilike v_search || '%' then 45.0 else 0.0 end) +
          (case when p.name ilike '%' || v_search || '%' then 25.0 else 0.0 end) +
          (case when coalesce(p.brand, '') ilike '%' || v_search || '%' then 18.0 else 0.0 end) +
          (case when coalesce(p.category, '') ilike '%' || v_search || '%' then 14.0 else 0.0 end) +
          (case when exists (select 1 from unnest(coalesce(p.tags, array[]::text[])) as t where t ilike '%' || v_search || '%') then 15.0 else 0.0 end) +
          (case when coalesce(p.description, '') ilike '%' || v_search || '%' then 8.0 else 0.0 end) +
          (ts_rank_cd(to_tsvector('simple', coalesce(p.name, '') || ' ' || coalesce(p.brand, '') || ' ' || coalesce(p.category, '') || ' ' || coalesce(p.description, '')), websearch_to_tsquery('simple', v_search))::double precision * 20.0) +
          (greatest(similarity(lower(p.name), lower(v_search)), similarity(lower(coalesce(p.brand, '')), lower(v_search)), similarity(lower(coalesce(p.category, '')), lower(v_search)))::double precision * 30.0)
        )
      end as relevance_score
    from public.products as p
    where p.is_active = true
      and (p_category is null or p.category = p_category)
      and (p_brand is null or p.brand = p_brand)
      and (p_min_price is null or (case when p.discount_price is not null and p.discount_price > 0 and p.discount_price < p.price then p.discount_price else p.price end) >= p_min_price)
      and (p_max_price is null or (case when p.discount_price is not null and p.discount_price > 0 and p.discount_price < p.price then p.discount_price else p.price end) <= p_max_price)
      and (
        p_discount is null
        or (p_discount = 'on-sale' and p.discount_price is not null and p.discount_price > 0 and p.discount_price < p.price)
        or (p_discount = 'regular-price' and (p.discount_price is null or p.discount_price = 0 or p.discount_price >= p.price))
      )
      and (
        p_stock is null
        or (p_stock = 'in-stock' and p.stock > 0)
        or (p_stock = 'low-stock' and p.stock > 0 and p.stock < 10)
        or (p_stock = 'out-of-stock' and p.stock = 0)
      )
      and (
        v_search is null
        or p.name ilike '%' || v_search || '%'
        or coalesce(p.brand, '') ilike '%' || v_search || '%'
        or coalesce(p.category, '') ilike '%' || v_search || '%'
        or coalesce(p.description, '') ilike '%' || v_search || '%'
        or exists (select 1 from unnest(coalesce(p.tags, array[]::text[])) as t where t ilike '%' || v_search || '%')
        or to_tsvector('simple', coalesce(p.name, '') || ' ' || coalesce(p.brand, '') || ' ' || coalesce(p.category, '') || ' ' || coalesce(p.description, '')) @@ websearch_to_tsquery('simple', v_search)
        or similarity(lower(p.name), lower(v_search)) >= 0.22
        or similarity(lower(coalesce(p.brand, '')), lower(v_search)) >= 0.28
        or similarity(lower(coalesce(p.category, '')), lower(v_search)) >= 0.28
      )
  )
  select
    s.id, s.name, s.slug, s.brand, s.category, s.price, s.discount_price, s.effective_price,
    s.stock, s.image_url, s.image_urls, s.description, s.tags, s.tax_rate, s.payment_methods,
    s.created_at, s.updated_at, s.relevance_score, count(*) over () as total_count
  from scored as s
  order by
    case when v_sort = 'relevance' and v_search is not null then s.relevance_score end desc nulls last,
    case when v_sort = 'price-asc' then s.effective_price end asc nulls last,
    case when v_sort = 'price-desc' then s.effective_price end desc nulls last,
    case when v_sort = 'name-asc' then lower(s.name) end asc nulls last,
    case when v_sort = 'name-desc' then lower(s.name) end desc nulls last,
    s.created_at desc,
    s.id asc
  limit v_limit
  offset v_offset;
end;
$$;

revoke all on function private.evaluate_product_stock_alert() from public, anon, authenticated, service_role;
revoke all on function private.admin_adjust_product_stock_impl(uuid, integer, text, text) from public, anon, authenticated, service_role;
grant execute on function private.admin_adjust_product_stock_impl(uuid, integer, text, text) to authenticated, service_role;
revoke all on function public.admin_adjust_product_stock(uuid, integer, text, text) from public, anon;
grant execute on function public.admin_adjust_product_stock(uuid, integer, text, text) to authenticated, service_role;

revoke all on function public.search_catalog_products(text, text, text, numeric, numeric, text, text, text, integer, integer) from public;
grant execute on function public.search_catalog_products(text, text, text, numeric, numeric, text, text, text, integer, integer) to anon, authenticated, service_role;
