-- Restrict non-linked administrator accounts to operator modules.
-- Linked admins retain full access, but must still match their bound browser token
-- and Supabase Auth session. Operators are limited to Dashboard, Products,
-- Orders, Notifications, and their own Session Management.

begin;

create or replace function private.is_admin_or_operator_safe()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, pg_temp
as $$
  select
    coalesce(auth.jwt() ->> 'role', '') = 'service_role'
    or exists (
      select 1
      from public.users as u
      where u.id = auth.uid()
        and u.role = 'admin'
        and (
          u.device_link_required is false
          or exists (
            select 1
            from public.admin_device_links as device_link
            where device_link.user_id = u.id
              and device_link.session_id::text = coalesce(auth.jwt() ->> 'session_id', '')
          )
        )
    );
$$;

-- Full administrator access is reserved for linked accounts only.
create or replace function private.is_admin_safe()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, pg_temp
as $$
  select
    coalesce(auth.jwt() ->> 'role', '') = 'service_role'
    or exists (
      select 1
      from public.users as u
      where u.id = auth.uid()
        and u.role = 'admin'
        and u.device_link_required is true
        and exists (
          select 1
          from public.admin_device_links as device_link
          where device_link.user_id = u.id
            and device_link.session_id::text = coalesce(auth.jwt() ->> 'session_id', '')
        )
    );
$$;

revoke all on function private.is_admin_or_operator_safe() from public, anon;
grant execute on function private.is_admin_or_operator_safe() to authenticated, service_role;
revoke all on function private.is_admin_safe() from public, anon;
grant execute on function private.is_admin_safe() to authenticated, service_role;

-- Keep full-administrator-only policies:
-- users_admin_insert, users_admin_delete, auth_logs_admin_read,
-- admin_audit_log_admin_read, payment_transactions_owner_or_admin_read,
-- integration_jobs_admin_read, integration_dlq_admin_read,
-- orders_admin_delete_terminal, and monitoring/payment-reconciliation APIs.
-- These continue to require private.is_admin_safe(); order deletion is untouched.

-- PRODUCTS: allow both linked admins and operators to manage the catalogue.
drop policy if exists "products_admin_delete" on public.products;
create policy "products_admin_delete"
on public.products for delete to authenticated
using ((select private.is_admin_or_operator_safe()));

drop policy if exists "products_admin_insert" on public.products;
create policy "products_admin_insert"
on public.products for insert to authenticated
with check ((select private.is_admin_or_operator_safe()));

drop policy if exists "products_admin_update" on public.products;
create policy "products_admin_update"
on public.products for update to authenticated
using ((select private.is_admin_or_operator_safe()))
with check ((select private.is_admin_or_operator_safe()));

drop policy if exists "products_read_active_or_admin" on public.products;
create policy "products_read_active_or_admin"
on public.products for select to authenticated
using (is_active = true or (select private.is_admin_or_operator_safe()));

-- ORDERS: operators may read/update orders but cannot delete archived records.
drop policy if exists "orders_read_owner_or_admin" on public.orders;
create policy "orders_read_owner_or_admin"
on public.orders for select to authenticated
using (
  user_id = (select auth.uid())
  or (select private.is_admin_or_operator_safe())
);

drop policy if exists "orders_admin_update" on public.orders;
create policy "orders_admin_update"
on public.orders for update to authenticated
using ((select private.is_admin_or_operator_safe()))
with check ((select private.is_admin_or_operator_safe()));

-- Order detail access follows the same operator module boundary.
drop policy if exists "order_items_read_owner_or_admin" on public.order_items;
create policy "order_items_read_owner_or_admin"
on public.order_items for select to authenticated
using (
  exists (
    select 1
    from public.orders as o
    where o.id = order_items.order_id
      and (
        o.user_id = (select auth.uid())
        or (select private.is_admin_or_operator_safe())
      )
  )
);

-- An operator can create customer order-status notifications, but can only
-- read/update/delete their own notification rows. Global admin notification
-- management remains linked-admin only.
drop policy if exists "notifications_owner_or_admin_insert" on public.notifications;
create policy "notifications_owner_or_admin_insert"
on public.notifications for insert to authenticated
with check (
  user_id = (select auth.uid())
  or (select private.is_admin_or_operator_safe())
);

-- INVENTORY: product operators can inspect stock movement and stock alert settings.
drop policy if exists "inventory_movements_admin_read" on public.inventory_movements;
create policy "inventory_movements_admin_read"
on public.inventory_movements for select to authenticated
using ((select private.is_admin_or_operator_safe()));

drop policy if exists "inventory_alert_settings_admin_all" on public.inventory_alert_settings;
create policy "inventory_alert_settings_admin_all"
on public.inventory_alert_settings for all to authenticated
using ((select private.is_admin_or_operator_safe()))
with check ((select private.is_admin_or_operator_safe()));

drop policy if exists "inventory_alert_states_admin_all" on public.inventory_alert_states;
create policy "inventory_alert_states_admin_all"
on public.inventory_alert_states for all to authenticated
using ((select private.is_admin_or_operator_safe()))
with check ((select private.is_admin_or_operator_safe()));

-- The stock adjustment SECURITY DEFINER implementation must enforce the same
-- operator permission explicitly because it bypasses table RLS.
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
as $function$
declare
  v_product record;
  v_delta integer;
  v_movement_id uuid;
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role'
     and not private.is_admin_or_operator_safe() then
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
$function$;

commit;
