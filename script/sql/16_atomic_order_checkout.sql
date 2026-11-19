-- =====================================================
-- 16_ATOMIC_ORDER_CHECKOUT.SQL
-- Requires public schema/tables, private validators/admin helper, and RLS baseline;
-- products.discount_price and orders.notes must already exist.
-- Do not apply until the target database migration history is verified.
-- =====================================================

begin;

do $$
declare
  v_unexpected_policy text;
begin
  if current_user not in (
    select rolname
    from pg_catalog.pg_roles
    where rolsuper or rolbypassrls
  ) then
    raise exception 'Migration 16 requires a superuser or BYPASSRLS migration role';
  end if;

  if to_regclass('public.orders') is null
     or to_regclass('public.order_items') is null
     or to_regclass('public.cart') is null
     or to_regclass('public.products') is null
     or to_regclass('public.users') is null
     or to_regprocedure('private.is_admin_safe()') is null
     or to_regprocedure('private.validate_price(numeric)') is null
     or to_regprocedure('private.validate_stock(integer)') is null
     or to_regprocedure('auth.uid()') is null then
    raise exception 'Migration 16 prerequisites are missing; verify the selected SQL baseline';
  end if;

  if to_regprocedure(
    'public.create_order_from_cart(text,text,text,text,text,text)'
  ) is not null then
    raise exception
      'Legacy six-argument checkout RPC exists; inspect and retire it before applying the idempotent checkout RPC';
  end if;

  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'products'
      and column_name = 'discount_price'
  ) or not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'products'
      and column_name = 'is_active'
  ) or not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'cart'
      and column_name in ('id', 'user_id', 'product_id', 'quantity')
    group by table_schema, table_name
    having count(*) = 4
  ) or not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'orders'
      and column_name in (
        'user_id', 'order_number', 'total_price', 'payment_method',
        'shipping_method', 'carrier', 'shipping_address', 'status',
        'cancel_reason', 'notes', 'updated_at'
      )
    group by table_schema, table_name
    having count(*) = 11
  ) or not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'products'
      and column_name in ('id', 'name', 'price', 'stock', 'updated_at')
    group by table_schema, table_name
    having count(*) = 5
  ) or not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'order_items'
      and column_name in ('order_id', 'product_id', 'quantity', 'price')
    group by table_schema, table_name
    having count(*) = 4
  ) then
    raise exception 'Migration 16 required columns are missing or incomplete';
  end if;

  select policyname
  into v_unexpected_policy
  from pg_catalog.pg_policies
  where schemaname = 'public'
    and tablename in ('orders', 'order_items')
    and policyname <> all (array[
      'orders_own', 'orders_admin', 'service_role_orders',
      'users_read_own_orders', 'users_create_own_orders',
      'users_update_own_orders', 'admin_read_all_orders',
      'admin_update_orders', 'service_role_orders_all',
      'orders_user_access', 'orders_admin_access', 'admin_all_orders',
      'orders_own_read', 'orders_read_own',
      'orders_insert_admin_only', 'orders_update_admin_only',
      'orders_delete_admin_only',
      'order_items_own', 'order_items_admin', 'service_role_order_items',
      'users_read_own_order_items', 'users_create_own_order_items',
      'admin_read_all_order_items', 'service_role_order_items_all',
      'order_items_user_access', 'order_items_admin_access',
      'admin_all_order_items', 'order_items_own_read',
      'order_items_read_own', 'order_items_insert_admin_only',
      'order_items_update_admin_only', 'order_items_delete_admin_only'
    ])
  limit 1;

  if v_unexpected_policy is not null then
    raise exception
      'Unreviewed policy "%" exists on orders/order_items; inventory and approve it before migration',
      v_unexpected_policy;
  end if;

  if exists (
    select 1
    from pg_catalog.pg_proc p
    join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    join pg_catalog.pg_roles r on r.oid = p.proowner
    where (
      (n.nspname = 'private' and p.proname in (
        'validate_price', 'validate_stock', 'is_admin_safe',
        'serialize_cart_user_writes', 'restore_order_stock_on_cancellation'
      ))
      or (n.nspname = 'public' and p.proname in (
        'create_order_from_cart', 'request_order_cancellation'
      ))
    )
      and not (r.rolsuper or r.rolbypassrls)
  ) then
    raise exception
      'A required SECURITY DEFINER function has an untrusted owner; inspect function owners before migration';
  end if;
end;
$$;

alter table public.orders
  add column if not exists checkout_idempotency_key uuid,
  add column if not exists stock_deducted_at timestamptz,
  add column if not exists stock_restored_at timestamptz,
  add column if not exists subtotal numeric,
  add column if not exists tax_rate numeric,
  add column if not exists tax_amount numeric,
  add column if not exists shipping_amount numeric;

alter table public.orders enable row level security;
alter table public.order_items enable row level security;

create unique index if not exists orders_user_checkout_idempotency_key
  on public.orders (user_id, checkout_idempotency_key)
  where checkout_idempotency_key is not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.orders'::regclass
      and conname = 'orders_subtotal_nonnegative'
  ) then
    alter table public.orders
      add constraint orders_subtotal_nonnegative
      check (subtotal is null or subtotal >= 0) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.orders'::regclass
      and conname = 'orders_tax_rate_valid'
  ) then
    alter table public.orders
      add constraint orders_tax_rate_valid
      check (tax_rate is null or tax_rate between 0 and 100) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.orders'::regclass
      and conname = 'orders_tax_amount_nonnegative'
  ) then
    alter table public.orders
      add constraint orders_tax_amount_nonnegative
      check (tax_amount is null or tax_amount >= 0) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.orders'::regclass
      and conname = 'orders_shipping_amount_nonnegative'
  ) then
    alter table public.orders
      add constraint orders_shipping_amount_nonnegative
      check (shipping_amount is null or shipping_amount >= 0) not valid;
  end if;
end;
$$;

create or replace function private.serialize_cart_user_writes()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is not null then
    perform 1
    from public.users
    where id = v_user_id
    for update;

    if not found then
      raise exception using errcode = '42501', message = 'Customer profile not found';
    end if;
  end if;

  return null;
end;
$$;

drop trigger if exists serialize_cart_user_writes on public.cart;
create trigger serialize_cart_user_writes
before insert or update or delete on public.cart
for each statement
execute function private.serialize_cart_user_writes();

revoke all on function private.serialize_cart_user_writes()
  from public, anon, authenticated, service_role;

create or replace function public.create_order_from_cart(
  p_order_number text,
  p_payment_method text,
  p_shipping_method text,
  p_carrier text,
  p_shipping_address text,
  p_notes text,
  p_idempotency_key uuid
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_cart_count bigint;
  v_item_count bigint := 0;
  v_item record;
  v_order_item record;
  v_items jsonb := '[]'::jsonb;
  v_subtotal numeric := 0;
  v_tax_rate numeric := 8;
  v_tax_amount numeric;
  v_shipping_amount numeric;
  v_total_price numeric;
  v_unit_price numeric;
  v_order_id uuid;
  v_existing_order record;
  v_deleted_count bigint;
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Authentication required';
  end if;

  if p_idempotency_key is null then
    raise exception using errcode = '22023', message = 'Checkout idempotency key is required';
  end if;

  perform 1
  from public.users
  where id = v_user_id
  for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'Customer profile not found';
  end if;

  select id, order_number, total_price
  into v_existing_order
  from public.orders
  where user_id = v_user_id
    and checkout_idempotency_key = p_idempotency_key;

  if found then
    return jsonb_build_object(
      'order_id', v_existing_order.id,
      'order_number', v_existing_order.order_number,
      'total_price', v_existing_order.total_price,
      'items', '[]'::jsonb,
      'created', false
    );
  end if;

  if p_order_number is null
     or p_order_number !~ '^HB-[A-Z0-9]{9}$' then
    raise exception using errcode = '22023', message = 'Invalid order number';
  end if;

  if p_payment_method is null
     or p_payment_method not in ('card', 'cod') then
    raise exception using errcode = '22023', message = 'Invalid payment method';
  end if;

  if p_shipping_method is null
     or p_shipping_method not in ('standard', 'express') then
    raise exception using errcode = '22023', message = 'Invalid shipping method';
  end if;

  if p_carrier is null
     or (p_shipping_method = 'standard' and p_carrier not in ('dhl', 'jne', 'jnt'))
     or (p_shipping_method = 'express' and p_carrier not in ('dhl', 'fedex')) then
    raise exception using errcode = '22023', message = 'Carrier is not available for this shipping method';
  end if;

  if p_shipping_address is null
     or length(btrim(p_shipping_address)) = 0
     or position(E'\n' in p_shipping_address) = 0 then
    raise exception using errcode = '22023', message = 'Invalid shipping address format';
  end if;

  if p_notes is not null and length(p_notes) > 500 then
    raise exception using errcode = '22023', message = 'Order notes cannot exceed 500 characters';
  end if;

  select count(*)
  into v_cart_count
  from public.cart
  where user_id = v_user_id;

  if v_cart_count = 0 then
    raise exception using errcode = 'P0001', message = 'Your cart is empty';
  end if;

  for v_item in
    select
      c.id as cart_id,
      c.product_id,
      c.quantity,
      p.name,
      p.price,
      p.discount_price,
      p.stock,
      p.is_active
    from public.cart c
    join public.products p on p.id = c.product_id
    where c.user_id = v_user_id
    order by p.id
    for update of c, p
  loop
    v_item_count := v_item_count + 1;

    if not v_item.is_active then
      raise exception using errcode = 'P0001', message = 'A cart product is no longer available';
    end if;

    if not private.validate_price(v_item.price)
       or not private.validate_stock(v_item.stock) then
      raise exception using errcode = '22023', message = 'A cart product has invalid price or stock';
    end if;

    if v_item.discount_price is not null
       and not private.validate_price(v_item.discount_price) then
      raise exception using errcode = '22023', message = 'A cart product has an invalid discount';
    end if;

    if v_item.quantity <= 0 or v_item.stock < v_item.quantity then
      raise exception using
        errcode = 'P0001',
        message = format(
          'Insufficient stock for %s (requested %s, available %s)',
          v_item.name,
          v_item.quantity,
          v_item.stock
        );
    end if;

    v_unit_price := case
      when v_item.discount_price > 0
        and v_item.discount_price < v_item.price
        then v_item.discount_price
      else v_item.price
    end;

    v_subtotal := v_subtotal + (v_unit_price * v_item.quantity);
    v_items := v_items || jsonb_build_array(
      jsonb_build_object(
        'cart_id', v_item.cart_id,
        'product_id', v_item.product_id,
        'product_name', v_item.name,
        'quantity', v_item.quantity,
        'unit_price', v_unit_price
      )
    );
  end loop;

  if v_item_count <> v_cart_count then
    raise exception using errcode = 'P0001', message = 'A cart product is unavailable';
  end if;

  v_tax_amount := round(v_subtotal * (v_tax_rate / 100), 2);
  v_shipping_amount := case
    when v_subtotal >= 100 then 0
    when p_shipping_method = 'standard' then 10.99
    else 24.99
  end;
  v_total_price := v_subtotal + v_tax_amount + v_shipping_amount;

  if not private.validate_price(v_total_price) then
    raise exception using errcode = '22023', message = 'Calculated order total is invalid';
  end if;

  insert into public.orders (
    user_id,
    order_number,
    total_price,
    subtotal,
    tax_rate,
    tax_amount,
    shipping_amount,
    payment_method,
    shipping_method,
    carrier,
    shipping_address,
    status,
    notes,
    checkout_idempotency_key,
    stock_deducted_at
  )
  values (
    v_user_id,
    p_order_number,
    v_total_price,
    v_subtotal,
    v_tax_rate,
    v_tax_amount,
    v_shipping_amount,
    p_payment_method,
    p_shipping_method,
    p_carrier,
    p_shipping_address,
    'pending',
    nullif(p_notes, ''),
    p_idempotency_key,
    now()
  )
  returning id into v_order_id;

  for v_order_item in
    select *
    from jsonb_to_recordset(v_items) as item(
      product_id uuid,
      quantity integer,
      unit_price numeric
    )
  loop
    insert into public.order_items (order_id, product_id, quantity, price)
    values (
      v_order_id,
      v_order_item.product_id,
      v_order_item.quantity,
      v_order_item.unit_price
    );

    update public.products
    set stock = stock - v_order_item.quantity,
        updated_at = now()
    where id = v_order_item.product_id
      and stock >= v_order_item.quantity;

    if not found then
      raise exception using errcode = 'P0001', message = 'Stock changed while placing the order';
    end if;
  end loop;

  delete from public.cart c
  using jsonb_to_recordset(v_items) as item(cart_id uuid)
  where c.id = item.cart_id
    and c.user_id = v_user_id;

  get diagnostics v_deleted_count = row_count;
  if v_deleted_count <> v_item_count then
    raise exception using errcode = 'P0001', message = 'Cart changed while placing the order';
  end if;

  return jsonb_build_object(
    'order_id', v_order_id,
    'order_number', p_order_number,
    'total_price', v_total_price,
    'items', v_items,
    'created', true
  );
end;
$$;

create or replace function public.request_order_cancellation(
  p_order_id uuid,
  p_reason text
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_order public.orders%rowtype;
  v_reason text := coalesce(
    nullif(btrim(p_reason), ''),
    'Customer requested order cancellation.'
  );
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Authentication required';
  end if;

  select *
  into v_order
  from public.orders
  where id = p_order_id
    and user_id = v_user_id
  for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'Order not found or access denied';
  end if;

  if v_order.status not in ('pending', 'confirmed') then
    raise exception using errcode = 'P0001', message = 'Order cannot be cancelled at this stage. Please contact support.';
  end if;

  update public.orders
  set status = 'canceled_request',
      cancel_reason = json_build_object(
        'from', v_order.status,
        'reason', v_reason
      )::text,
      updated_at = now()
  where id = p_order_id;

  return true;
end;
$$;

create or replace function private.restore_order_stock_on_cancellation()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, pg_temp
as $$
declare
  v_item record;
begin
  if old.status = 'canceled_request'
     and new.status = 'cancelled'
     and old.stock_deducted_at is not null
     and old.stock_restored_at is null then
    for v_item in
      select product_id, sum(quantity)::bigint as quantity
      from public.order_items
      where order_id = old.id
        and product_id is not null
      group by product_id
      order by product_id
    loop
      update public.products
      set stock = stock + v_item.quantity::integer,
          updated_at = now()
      where id = v_item.product_id;
    end loop;

    new.stock_restored_at := now();
  end if;

  return new;
end;
$$;

drop trigger if exists restore_order_stock_on_cancellation on public.orders;
create trigger restore_order_stock_on_cancellation
before update of status on public.orders
for each row
when (old.status = 'canceled_request' and new.status = 'cancelled')
execute function private.restore_order_stock_on_cancellation();

revoke all on function private.restore_order_stock_on_cancellation()
  from public, anon, authenticated, service_role;

revoke all on function public.create_order_from_cart(text, text, text, text, text, text, uuid)
  from public, anon, service_role;
grant execute on function public.create_order_from_cart(text, text, text, text, text, text, uuid)
  to authenticated;

revoke all on function public.request_order_cancellation(uuid, text)
  from public, anon, service_role;
grant execute on function public.request_order_cancellation(uuid, text)
  to authenticated;

grant select, insert, update, delete on public.orders to authenticated;
grant select, insert on public.order_items to authenticated;
grant all on public.orders, public.order_items to service_role;

-- Replace owner-wide policies with customer read access.
drop policy if exists "orders_own" on public.orders;
drop policy if exists "orders_own_read" on public.orders;
drop policy if exists "users_read_own_orders" on public.orders;
drop policy if exists "users_create_own_orders" on public.orders;
drop policy if exists "users_update_own_orders" on public.orders;
drop policy if exists "orders_user_access" on public.orders;
drop policy if exists "orders_read_own" on public.orders;
drop policy if exists "orders_admin_access" on public.orders;
drop policy if exists "admin_read_all_orders" on public.orders;
drop policy if exists "admin_update_orders" on public.orders;
drop policy if exists "admin_all_orders" on public.orders;
drop policy if exists "service_role_orders_all" on public.orders;

create policy "orders_read_own"
on public.orders for select
to authenticated
using (user_id = auth.uid());

drop policy if exists "orders_admin" on public.orders;
create policy "orders_admin"
on public.orders for all
to authenticated
using (private.is_admin_safe())
with check (private.is_admin_safe());

drop policy if exists "service_role_orders" on public.orders;
create policy "service_role_orders"
on public.orders for all
to service_role
using (true)
with check (true);

-- Restrictive policies prevent legacy permissive policies from granting customer writes.
drop policy if exists "orders_insert_admin_only" on public.orders;
create policy "orders_insert_admin_only"
on public.orders as restrictive for insert
to authenticated
with check (private.is_admin_safe());

drop policy if exists "orders_update_admin_only" on public.orders;
create policy "orders_update_admin_only"
on public.orders as restrictive for update
to authenticated
using (private.is_admin_safe())
with check (private.is_admin_safe());

drop policy if exists "orders_delete_admin_only" on public.orders;
create policy "orders_delete_admin_only"
on public.orders as restrictive for delete
to authenticated
using (private.is_admin_safe());

drop policy if exists "order_items_own" on public.order_items;
drop policy if exists "order_items_own_read" on public.order_items;
drop policy if exists "users_read_own_order_items" on public.order_items;
drop policy if exists "users_create_own_order_items" on public.order_items;
drop policy if exists "order_items_user_access" on public.order_items;
drop policy if exists "order_items_read_own" on public.order_items;
drop policy if exists "order_items_admin_access" on public.order_items;
drop policy if exists "admin_read_all_order_items" on public.order_items;
drop policy if exists "admin_all_order_items" on public.order_items;
drop policy if exists "service_role_order_items_all" on public.order_items;

create policy "order_items_read_own"
on public.order_items for select
to authenticated
using (
  exists (
    select 1
    from public.orders
    where orders.id = order_items.order_id
      and orders.user_id = auth.uid()
  )
);

drop policy if exists "order_items_admin" on public.order_items;
create policy "order_items_admin"
on public.order_items for all
to authenticated
using (private.is_admin_safe())
with check (private.is_admin_safe());

drop policy if exists "service_role_order_items" on public.order_items;
create policy "service_role_order_items"
on public.order_items for all
to service_role
using (true)
with check (true);

drop policy if exists "order_items_insert_admin_only" on public.order_items;
create policy "order_items_insert_admin_only"
on public.order_items as restrictive for insert
to authenticated
with check (private.is_admin_safe());

drop policy if exists "order_items_update_admin_only" on public.order_items;
create policy "order_items_update_admin_only"
on public.order_items as restrictive for update
to authenticated
using (private.is_admin_safe())
with check (private.is_admin_safe());

drop policy if exists "order_items_delete_admin_only" on public.order_items;
create policy "order_items_delete_admin_only"
on public.order_items as restrictive for delete
to authenticated
using (private.is_admin_safe());

revoke insert, update, delete on public.orders from public, anon;
revoke insert, update, delete on public.order_items from public, anon;

commit;
