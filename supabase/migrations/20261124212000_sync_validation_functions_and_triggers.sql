-- Synchronize validation helpers, validation functions, and triggers
-- with script/database/02_functions_triggers.sql.

-- =====================================================
-- SECTION 1: VALIDATION HELPER FUNCTIONS
-- =====================================================

create or replace function private.validate_email(p_email text)
returns boolean
language sql
immutable
set search_path = pg_catalog, pg_temp
as $$
  select p_email ~ '^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$';
$$;

create or replace function private.validate_phone(p_phone text)
returns boolean
language sql
immutable
set search_path = pg_catalog, pg_temp
as $$
  select p_phone is null or p_phone ~ '^\+?[1-9]\d{1,14}$';
$$;

create or replace function private.validate_slug(p_slug text)
returns boolean
language sql
immutable
set search_path = pg_catalog, pg_temp
as $$
  select p_slug ~ '^[a-z0-9\-]+$' and length(p_slug) between 3 and 100;
$$;

create or replace function private.validate_rating(p_rating integer)
returns boolean
language sql
immutable
set search_path = pg_catalog, pg_temp
as $$
  select p_rating between 1 and 5;
$$;

-- =====================================================
-- SECTION 2: PRODUCT VALIDATION
-- =====================================================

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

-- =====================================================
-- SECTION 3: USER VALIDATION
-- =====================================================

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

-- =====================================================
-- SECTION 4: ORDER VALIDATION
-- =====================================================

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

-- =====================================================
-- SECTION 5: VALIDATION TRIGGERS
-- =====================================================

drop trigger if exists trg_validate_product on public.products;
create trigger trg_validate_product
  before insert or update on public.products
  for each row
  execute function private.validate_product_data();

drop trigger if exists trg_validate_user on public.users;
create trigger trg_validate_user
  before insert or update on public.users
  for each row
  execute function private.validate_user_data();

drop trigger if exists trg_validate_order on public.orders;
create trigger trg_validate_order
  before insert or update on public.orders
  for each row
  execute function private.validate_order_data();