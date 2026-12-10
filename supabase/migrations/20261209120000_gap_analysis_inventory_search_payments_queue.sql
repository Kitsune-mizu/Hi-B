-- Hikaru Bouken forward migration:
-- 1. Inventory movement ledger & configurable critical/out-of-stock alert rules
-- 2. Catalog search relevance (FTS + pg_trgm typo tolerance) & server-side pagination RPC
-- 3. Payment transaction audit records & durable integration job queue / DLQ

begin;

-- PG_TRGM_SCHEMA_SETUP
-- Keep trigram extension objects outside the exposed public schema.
CREATE SCHEMA IF NOT EXISTS extensions;

DO $trgm_schema$
DECLARE
  v_schema text;
BEGIN
  SELECT n.nspname
    INTO v_schema
    FROM pg_extension AS e
    JOIN pg_namespace AS n ON n.oid = e.extnamespace
   WHERE e.extname = 'pg_trgm';

  IF v_schema IS NULL THEN
    EXECUTE 'CREATE EXTENSION pg_trgm WITH SCHEMA extensions';
  ELSIF v_schema <> 'extensions' THEN
    EXECUTE 'ALTER EXTENSION pg_trgm SET SCHEMA extensions';
  END IF;
END;
$trgm_schema$;
GRANT USAGE ON SCHEMA extensions TO anon, authenticated, service_role;

-- =====================================================
-- 1. INVENTORY MOVEMENT LEDGER & ALERT CONFIGURATION
-- =====================================================

create table if not exists public.inventory_movements (
  id             uuid        primary key default gen_random_uuid(),
  product_id     uuid        not null references public.products(id) on delete cascade,
  quantity_delta integer     not null check (quantity_delta <> 0),
  stock_before   integer     not null check (stock_before >= 0),
  stock_after    integer     not null check (stock_after >= 0),
  movement_type  text        not null check (
    movement_type in (
      'checkout_deduction',
      'cancellation_restore',
      'manual_adjustment',
      'initial_stock',
      'restock'
    )
  ),
  reason         text        not null check (length(btrim(reason)) > 0),
  reference_id   text,
  actor_id       uuid        references public.users(id) on delete set null,
  created_at     timestamptz not null default now()
);

create index if not exists idx_inventory_movements_product_created
  on public.inventory_movements(product_id, created_at desc);
create index if not exists idx_inventory_movements_type_created
  on public.inventory_movements(movement_type, created_at desc);
create index if not exists idx_inventory_movements_reference
  on public.inventory_movements(reference_id)
  where reference_id is not null;

create table if not exists public.inventory_alert_settings (
  id                       uuid        primary key default gen_random_uuid(),
  product_id               uuid        unique references public.products(id) on delete cascade,
  low_stock_threshold      integer     not null default 10 check (low_stock_threshold >= 1 and low_stock_threshold <= 10000),
  critical_stock_threshold integer     not null default 3 check (critical_stock_threshold >= 0 and critical_stock_threshold <= 10000),
  notify_out_of_stock      boolean     not null default true,
  updated_by               uuid        references public.users(id) on delete set null,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  constraint inventory_alert_settings_threshold_order
    check (critical_stock_threshold <= low_stock_threshold)
);

create unique index if not exists inventory_alert_settings_global_default_idx
  on public.inventory_alert_settings ((true))
  where product_id is null;

insert into public.inventory_alert_settings (
  product_id,
  low_stock_threshold,
  critical_stock_threshold,
  notify_out_of_stock
)
values (null, 10, 3, true)
on conflict do nothing;

create table if not exists public.inventory_alert_states (
  product_id          uuid        primary key references public.products(id) on delete cascade,
  last_alert_state    text        not null default 'healthy'
    check (last_alert_state in ('healthy', 'low', 'critical', 'out_of_stock')),
  last_notified_stock integer,
  last_notified_at    timestamptz,
  updated_at          timestamptz not null default now()
);

drop trigger if exists trg_inventory_alert_settings_updated_at on public.inventory_alert_settings;
create trigger trg_inventory_alert_settings_updated_at
before update on public.inventory_alert_settings
for each row execute function private.set_updated_at();

drop trigger if exists trg_inventory_alert_states_updated_at on public.inventory_alert_states;
create trigger trg_inventory_alert_states_updated_at
before update on public.inventory_alert_states
for each row execute function private.set_updated_at();

-- Deduplicated critical & out-of-stock notification evaluator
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
          user_id,
          title,
          type,
          category,
          priority,
          message,
          link,
          metadata,
          read_status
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

-- Update atomic checkout implementation so stock deduction and inventory_movements ledger occur in one transaction
create or replace function private.create_order_from_cart_impl(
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
  v_stock_before integer;
  v_stock_after integer;
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Authentication required';
  end if;

  if p_idempotency_key is null then
    raise exception using errcode = '22023', message = 'Checkout idempotency key is required';
  end if;

  perform 1
    from public.users as u
   where u.id = v_user_id
   for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'Customer profile not found';
  end if;

  select o.id, o.order_number, o.total_price
    into v_existing_order
    from public.orders as o
   where o.user_id = v_user_id
     and o.checkout_idempotency_key = p_idempotency_key;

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
     or (
       p_shipping_method = 'standard'
       and p_carrier not in ('dhl', 'jne', 'jnt')
     )
     or (
       p_shipping_method = 'express'
       and p_carrier not in ('dhl', 'fedex')
     ) then
    raise exception using
      errcode = '22023',
      message = 'Carrier is not available for this shipping method';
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
    from public.cart as c
   where c.user_id = v_user_id;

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
    from public.cart as c
    join public.products as p on p.id = c.product_id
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
      raise exception using
        errcode = '22023',
        message = 'A cart product has invalid price or stock';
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
      product_name text,
      quantity integer,
      unit_price numeric
    )
  loop
    insert into public.order_items (
      order_id,
      product_id,
      product_name_snapshot,
      quantity,
      price
    )
    values (
      v_order_id,
      v_order_item.product_id,
      v_order_item.product_name,
      v_order_item.quantity,
      v_order_item.unit_price
    );

    update public.products
       set stock = stock - v_order_item.quantity,
           updated_at = now()
     where id = v_order_item.product_id
       and stock >= v_order_item.quantity
     returning stock + v_order_item.quantity, stock
       into v_stock_before, v_stock_after;

    if not found then
      raise exception using errcode = 'P0001', message = 'Stock changed while placing the order';
    end if;

    insert into public.inventory_movements (
      product_id,
      quantity_delta,
      stock_before,
      stock_after,
      movement_type,
      reason,
      reference_id,
      actor_id
    )
    values (
      v_order_item.product_id,
      -v_order_item.quantity,
      v_stock_before,
      v_stock_after,
      'checkout_deduction',
      format('Order checkout #%s', p_order_number),
      v_order_id::text,
      v_user_id
    );
  end loop;

  delete from public.cart as c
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

-- Update cancellation stock restoration trigger to log inventory_movements atomically
create or replace function private.restore_order_stock_on_cancellation()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, pg_temp
as $$
declare
  v_item record;
  v_stock_before integer;
  v_stock_after integer;
begin
  if old.status = 'canceled_request'
     and new.status = 'cancelled'
     and old.stock_deducted_at is not null
     and old.stock_restored_at is null then
    for v_item in
      select oi.product_id, sum(oi.quantity)::bigint as quantity
        from public.order_items as oi
       where oi.order_id = old.id
         and oi.product_id is not null
       group by oi.product_id
       order by oi.product_id
    loop
      update public.products as p
         set stock = p.stock + v_item.quantity::integer,
             updated_at = now()
       where p.id = v_item.product_id
       returning stock - v_item.quantity::integer, stock
         into v_stock_before, v_stock_after;

      if found then
        insert into public.inventory_movements (
          product_id,
          quantity_delta,
          stock_before,
          stock_after,
          movement_type,
          reason,
          reference_id,
          actor_id
        )
        values (
          v_item.product_id,
          v_item.quantity::integer,
          v_stock_before,
          v_stock_after,
          'cancellation_restore',
          format('Order cancellation approved #%s', old.order_number),
          old.id::text,
          auth.uid()
        );
      end if;
    end loop;

    new.stock_restored_at := now();
  end if;

  return new;
end;
$$;

-- Atomic admin manual stock adjustment RPC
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
    product_id,
    quantity_delta,
    stock_before,
    stock_after,
    movement_type,
    reason,
    reference_id,
    actor_id
  )
  values (
    p_product_id,
    v_delta,
    v_product.stock,
    p_new_stock,
    p_movement_type,
    btrim(p_reason),
    null,
    auth.uid()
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
    p_product_id,
    p_new_stock,
    p_movement_type,
    p_reason
  );
$function$;

-- =====================================================
-- 2. CATALOG SEARCH RELEVANCE, TRGM TYPO TOLERANCE & PAGINATION
-- =====================================================

create index if not exists idx_products_name_trgm
  on public.products using gin (name extensions.gin_trgm_ops);
create index if not exists idx_products_brand_trgm
  on public.products using gin (brand extensions.gin_trgm_ops);
create index if not exists idx_products_category_trgm
  on public.products using gin (category extensions.gin_trgm_ops);
create index if not exists idx_products_fts
  on public.products using gin (
    to_tsvector(
      'simple',
      coalesce(name, '') || ' ' ||
      coalesce(brand, '') || ' ' ||
      coalesce(category, '') || ' ' ||
      coalesce(description, '')
    )
  );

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
      p.id,
      p.name,
      p.slug,
      p.brand,
      p.category,
      p.price,
      p.discount_price,
      case
        when p.discount_price is not null and p.discount_price > 0 and p.discount_price < p.price
          then p.discount_price
        else p.price
      end as effective_price,
      p.stock,
      p.image_url,
      p.image_urls,
      p.description,
      p.tags,
      p.tax_rate,
      p.payment_methods,
      p.created_at,
      p.updated_at,
      case
        when v_search is null then 0::double precision
        else (
          (case when lower(p.name) = lower(v_search) then 100.0 else 0.0 end) +
          (case when p.name ilike v_search || '%' then 45.0 else 0.0 end) +
          (case when p.name ilike '%' || v_search || '%' then 25.0 else 0.0 end) +
          (case when coalesce(p.brand, '') ilike '%' || v_search || '%' then 18.0 else 0.0 end) +
          (case when coalesce(p.category, '') ilike '%' || v_search || '%' then 14.0 else 0.0 end) +
          (case when exists (
            select 1 from unnest(coalesce(p.tags, array[]::text[])) as t
            where t ilike '%' || v_search || '%'
          ) then 15.0 else 0.0 end) +
          (case when coalesce(p.description, '') ilike '%' || v_search || '%' then 8.0 else 0.0 end) +
          (ts_rank_cd(
            to_tsvector(
              'simple',
              coalesce(p.name, '') || ' ' ||
              coalesce(p.brand, '') || ' ' ||
              coalesce(p.category, '') || ' ' ||
              coalesce(p.description, '')
            ),
            websearch_to_tsquery('simple', v_search)
          )::double precision * 20.0) +
          (greatest(
            similarity(lower(p.name), lower(v_search)),
            similarity(lower(coalesce(p.brand, '')), lower(v_search)),
            similarity(lower(coalesce(p.category, '')), lower(v_search))
          )::double precision * 30.0)
        )
      end as relevance_score
    from public.products as p
    where p.is_active = true
      and (p_category is null or p.category = p_category)
      and (p_brand is null or p.brand = p_brand)
      and (
        p_min_price is null or
        (case when p.discount_price is not null and p.discount_price > 0 and p.discount_price < p.price then p.discount_price else p.price end) >= p_min_price
      )
      and (
        p_max_price is null or
        (case when p.discount_price is not null and p.discount_price > 0 and p.discount_price < p.price then p.discount_price else p.price end) <= p_max_price
      )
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
        or exists (
          select 1 from unnest(coalesce(p.tags, array[]::text[])) as t
          where t ilike '%' || v_search || '%'
        )
        or to_tsvector(
          'simple',
          coalesce(p.name, '') || ' ' ||
          coalesce(p.brand, '') || ' ' ||
          coalesce(p.category, '') || ' ' ||
          coalesce(p.description, '')
        ) @@ websearch_to_tsquery('simple', v_search)
        or similarity(lower(p.name), lower(v_search)) >= 0.22
        or similarity(lower(coalesce(p.brand, '')), lower(v_search)) >= 0.28
        or similarity(lower(coalesce(p.category, '')), lower(v_search)) >= 0.28
      )
  )
  select
    s.id,
    s.name,
    s.slug,
    s.brand,
    s.category,
    s.price,
    s.discount_price,
    s.effective_price,
    s.stock,
    s.image_url,
    s.image_urls,
    s.description,
    s.tags,
    s.tax_rate,
    s.payment_methods,
    s.created_at,
    s.updated_at,
    s.relevance_score,
    count(*) over () as total_count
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

-- =====================================================
-- 3. PAYMENT TRANSACTION AUDIT & DURABLE QUEUE / DLQ
-- =====================================================

create table if not exists public.payment_transactions (
  id                        uuid        primary key default gen_random_uuid(),
  order_id                  uuid        not null references public.orders(id) on delete cascade,
  provider                  text        not null default 'stripe' check (provider in ('stripe')),
  provider_session_id       text        unique,
  provider_payment_intent_id text,
  status                    text        not null check (
    status in ('initiated', 'pending', 'paid', 'expired', 'failed', 'requires_reconciliation')
  ),
  amount_cents              integer     not null check (amount_cents >= 0),
  currency                  char(3)     not null default 'USD',
  last_event_id             text,
  last_error                text,
  reconciled_at             timestamptz,
  metadata                  jsonb       not null default '{}'::jsonb,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now()
);

create index if not exists idx_payment_transactions_order_created
  on public.payment_transactions(order_id, created_at desc);
create index if not exists idx_payment_transactions_status_updated
  on public.payment_transactions(status, updated_at asc);

drop trigger if exists trg_payment_transactions_updated_at on public.payment_transactions;
create trigger trg_payment_transactions_updated_at
before update on public.payment_transactions
for each row execute function private.set_updated_at();

create table if not exists public.integration_jobs (
  id              uuid        primary key default gen_random_uuid(),
  job_type        text        not null check (
    job_type in ('stripe_reconciliation', 'stock_alert_dispatch', 'webhook_retry')
  ),
  idempotency_key text        not null unique,
  payload         jsonb       not null default '{}'::jsonb,
  status          text        not null default 'pending' check (
    status in ('pending', 'processing', 'completed', 'dead_letter')
  ),
  attempts        integer     not null default 0 check (attempts >= 0),
  max_attempts    integer     not null default 3 check (max_attempts >= 1 and max_attempts <= 10),
  next_run_at     timestamptz not null default now(),
  last_error      text,
  locked_at       timestamptz,
  completed_at    timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists idx_integration_jobs_status_next_run
  on public.integration_jobs(status, next_run_at asc);

drop trigger if exists trg_integration_jobs_updated_at on public.integration_jobs;
create trigger trg_integration_jobs_updated_at
before update on public.integration_jobs
for each row execute function private.set_updated_at();

create table if not exists public.integration_dead_letter_queue (
  id              uuid        primary key default gen_random_uuid(),
  source_job_id   uuid        references public.integration_jobs(id) on delete set null,
  job_type        text        not null,
  idempotency_key text        not null,
  payload         jsonb       not null default '{}'::jsonb,
  attempts        integer     not null check (attempts >= 0),
  last_error      text        not null,
  resolved_at     timestamptz,
  resolved_by     uuid        references public.users(id) on delete set null,
  created_at      timestamptz not null default now()
);

create index if not exists idx_integration_dlq_unresolved_created
  on public.integration_dead_letter_queue(resolved_at, created_at desc);

-- =====================================================
-- 4. RLS & LEAST-PRIVILEGE GRANTS
-- =====================================================

revoke all on table
  public.inventory_movements,
  public.inventory_alert_settings,
  public.inventory_alert_states,
  public.payment_transactions,
  public.integration_jobs,
  public.integration_dead_letter_queue
from public, anon, authenticated, service_role;

alter table public.inventory_movements              enable row level security;
alter table public.inventory_alert_settings         enable row level security;
alter table public.inventory_alert_states           enable row level security;
alter table public.payment_transactions             enable row level security;
alter table public.integration_jobs                 enable row level security;
alter table public.integration_dead_letter_queue    enable row level security;

grant select on public.inventory_movements to authenticated;
grant select, insert, update, delete on public.inventory_movements to service_role;

drop policy if exists "inventory_movements_admin_read" on public.inventory_movements;
create policy "inventory_movements_admin_read"
on public.inventory_movements for select to authenticated
using ((select private.is_admin_safe()));

drop policy if exists "service_role_inventory_movements" on public.inventory_movements;
create policy "service_role_inventory_movements"
on public.inventory_movements for all to service_role
using (true) with check (true);

grant select, insert, update, delete on public.inventory_alert_settings to authenticated, service_role;
drop policy if exists "inventory_alert_settings_admin_all" on public.inventory_alert_settings;
create policy "inventory_alert_settings_admin_all"
on public.inventory_alert_settings for all to authenticated
using ((select private.is_admin_safe()))
with check ((select private.is_admin_safe()));

drop policy if exists "service_role_inventory_alert_settings" on public.inventory_alert_settings;
create policy "service_role_inventory_alert_settings"
on public.inventory_alert_settings for all to service_role
using (true) with check (true);

grant select, insert, update, delete on public.inventory_alert_states to authenticated, service_role;
drop policy if exists "inventory_alert_states_admin_all" on public.inventory_alert_states;
create policy "inventory_alert_states_admin_all"
on public.inventory_alert_states for all to authenticated
using ((select private.is_admin_safe()))
with check ((select private.is_admin_safe()));

drop policy if exists "service_role_inventory_alert_states" on public.inventory_alert_states;
create policy "service_role_inventory_alert_states"
on public.inventory_alert_states for all to service_role
using (true) with check (true);

grant select on public.payment_transactions to authenticated;
grant select, insert, update, delete on public.payment_transactions to service_role;
drop policy if exists "payment_transactions_owner_or_admin_read" on public.payment_transactions;
create policy "payment_transactions_owner_or_admin_read"
on public.payment_transactions for select to authenticated
using (
  (select private.is_admin_safe())
  or exists (
    select 1 from public.orders as o
    where o.id = payment_transactions.order_id
      and o.user_id = (select auth.uid())
  )
);

drop policy if exists "service_role_payment_transactions" on public.payment_transactions;
create policy "service_role_payment_transactions"
on public.payment_transactions for all to service_role
using (true) with check (true);

grant select on public.integration_jobs to authenticated;
grant select, insert, update, delete on public.integration_jobs to service_role;
drop policy if exists "integration_jobs_admin_read" on public.integration_jobs;
create policy "integration_jobs_admin_read"
on public.integration_jobs for select to authenticated
using ((select private.is_admin_safe()));

drop policy if exists "service_role_integration_jobs" on public.integration_jobs;
create policy "service_role_integration_jobs"
on public.integration_jobs for all to service_role
using (true) with check (true);

grant select on public.integration_dead_letter_queue to authenticated;
grant select, insert, update, delete on public.integration_dead_letter_queue to service_role;
drop policy if exists "integration_dlq_admin_read" on public.integration_dead_letter_queue;
create policy "integration_dlq_admin_read"
on public.integration_dead_letter_queue for select to authenticated
using ((select private.is_admin_safe()));

drop policy if exists "service_role_integration_dlq" on public.integration_dead_letter_queue;
create policy "service_role_integration_dlq"
on public.integration_dead_letter_queue for all to service_role
using (true) with check (true);

-- Function permissions
revoke all on function private.evaluate_product_stock_alert() from public, anon, authenticated, service_role;
revoke all on function private.admin_adjust_product_stock_impl(uuid, integer, text, text) from public, anon, authenticated, service_role;
grant execute on function private.admin_adjust_product_stock_impl(uuid, integer, text, text) to authenticated, service_role;
revoke all on function public.admin_adjust_product_stock(uuid, integer, text, text) from public, anon;
grant execute on function public.admin_adjust_product_stock(uuid, integer, text, text) to authenticated, service_role;

revoke all on function public.search_catalog_products(text, text, text, numeric, numeric, text, text, text, integer, integer) from public;
grant execute on function public.search_catalog_products(text, text, text, numeric, numeric, text, text, text, integer, integer) to anon, authenticated, service_role;

-- INVENTORY AND QUEUE FOREIGN KEY INDEXES (Advisor lint 0001)
CREATE INDEX IF NOT EXISTS idx_integration_dlq_resolved_by
  ON public.integration_dead_letter_queue (resolved_by);

CREATE INDEX IF NOT EXISTS idx_integration_dlq_source_job_id
  ON public.integration_dead_letter_queue (source_job_id);

CREATE INDEX IF NOT EXISTS idx_inventory_alert_settings_updated_by
  ON public.inventory_alert_settings (updated_by);

CREATE INDEX IF NOT EXISTS idx_inventory_movements_actor_id
  ON public.inventory_movements (actor_id);

notify pgrst, 'reload schema';

commit;
