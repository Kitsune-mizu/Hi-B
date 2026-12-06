-- Hikaru Bouken database rebuild (draft)
-- Purpose: add fail-closed role checks, trusted user provisioning, timestamps,
-- and the single-table saved-payment compatibility API.
-- Depends on: 20261119090100_core_tables.sql and
-- 20261119090200_account_support_tables.sql.
-- No auth.users profile-creation trigger is installed: the current signup action
-- explicitly inserts public.users after Auth Admin creates auth.users. A second
-- profile-creation trigger would make that existing insert fail on the primary key.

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

create or replace function private.validate_stock(p_stock integer)
returns boolean
language sql
immutable
set search_path = pg_catalog, pg_temp
as $$
  select p_stock is not null and p_stock >= 0;
$$;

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

drop trigger if exists users_guard_role on public.users;

create trigger users_guard_role
before insert or update of role on public.users
for each row execute function private.guard_user_role();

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

drop trigger if exists users_set_updated_at on public.users;

create trigger users_set_updated_at
before update on public.users
for each row execute function private.set_updated_at();

drop trigger if exists products_set_updated_at on public.products;

create trigger products_set_updated_at
before update on public.products
for each row execute function private.set_updated_at();

drop trigger if exists cart_set_updated_at on public.cart;

create trigger cart_set_updated_at
before update on public.cart
for each row execute function private.set_updated_at();

drop trigger if exists orders_set_updated_at on public.orders;

create trigger orders_set_updated_at
before update on public.orders
for each row execute function private.set_updated_at();

drop trigger if exists user_profile_entries_set_updated_at on public.user_profile_entries;

create trigger user_profile_entries_set_updated_at
before update on public.user_profile_entries
for each row execute function private.set_updated_at();

drop trigger if exists reviews_set_updated_at on public.reviews;

create trigger reviews_set_updated_at
before update on public.reviews
for each row execute function private.set_updated_at();

drop trigger if exists payment_methods_set_updated_at on public.payment_methods;

create trigger payment_methods_set_updated_at
before update on public.payment_methods
for each row execute function private.set_updated_at();

drop trigger if exists notification_settings_set_updated_at on public.notification_settings;

create trigger notification_settings_set_updated_at
before update on public.notification_settings
for each row execute function private.set_updated_at();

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

create or replace view public.saved_payment_methods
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

drop trigger if exists saved_payment_methods_write on public.saved_payment_methods;

create trigger saved_payment_methods_write
instead of insert or update or delete on public.saved_payment_methods
for each row execute function private.write_saved_payment_methods_view();

revoke all on function private.is_admin_safe() from public, anon;
revoke all on function private.validate_price(numeric) from public, anon, authenticated, service_role;
revoke all on function private.validate_stock(integer) from public, anon, authenticated, service_role;
revoke all on function private.guard_user_role() from public, anon, authenticated, service_role;
revoke all on function private.set_updated_at() from public, anon, authenticated, service_role;
revoke all on function private.write_saved_payment_methods_view()
  from public, anon, authenticated, service_role;
revoke all on function public.provision_user(uuid, text, text)
  from public, anon, authenticated;

grant execute on function private.is_admin_safe() to authenticated, service_role;
grant execute on function public.provision_user(uuid, text, text) to service_role;
