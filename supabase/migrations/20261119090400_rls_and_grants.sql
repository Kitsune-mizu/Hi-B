-- Hikaru Bouken database rebuild (draft)
-- Purpose: establish least-privilege access for application and trusted server roles.
-- Depends on: migrations 20261119090000 through 20261119090300.
-- The schema is a fresh baseline; no legacy policies are dropped or merged here.
-- service_role is a trusted server credential and must never reach browser code.

revoke all on table
  public.users,
  public.products,
  public.cart,
  public.wishlist,
  public.orders,
  public.order_items,
  public.user_profile_entries,
  public.reviews,
  public.payment_methods,
  public.notifications,
  public.notification_settings,
  public.login_history,
  public.password_history,
  public.auth_logs,
  public.verification_logs,
  public.admin_audit_log,
  public.audit_logs,
  public.saved_payment_methods
from public, anon, authenticated, service_role;

alter table public.users enable row level security;
alter table public.products enable row level security;
alter table public.cart enable row level security;
alter table public.wishlist enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.user_profile_entries enable row level security;
alter table public.reviews enable row level security;
alter table public.payment_methods enable row level security;
alter table public.notifications enable row level security;
alter table public.notification_settings enable row level security;
alter table public.login_history enable row level security;
alter table public.password_history enable row level security;
alter table public.auth_logs enable row level security;
alter table public.verification_logs enable row level security;
alter table public.admin_audit_log enable row level security;
alter table public.audit_logs enable row level security;

grant select (id, name) on public.users to anon;
grant select on public.users to authenticated, service_role;
grant update (
  name,
  phone,
  address,
  country,
  province,
  city,
  district,
  subdistrict,
  postal_code,
  street,
  avatar_url
) on public.users to authenticated;
grant select, insert, update, delete on public.users to service_role;

drop policy if exists users_read_self_or_admin on public.users;

create policy users_read_self_or_admin
on public.users for select
to authenticated
using (id = auth.uid() or private.is_admin_safe());

drop policy if exists users_public_review_names on public.users;

create policy users_public_review_names
on public.users for select
to anon, authenticated
using (
  exists (
    select 1
    from public.reviews as r
    where r.user_id = users.id
  )
);

drop policy if exists users_update_self on public.users;

create policy users_update_self
on public.users for update
to authenticated
using (id = auth.uid())
with check (id = auth.uid());

grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;
grant select, insert, update, delete on public.products to service_role;

drop policy if exists products_read_active on public.products;

create policy products_read_active
on public.products for select
to anon, authenticated
using (is_active);

drop policy if exists products_admin_manage on public.products;

create policy products_admin_manage
on public.products for all
to authenticated
using (private.is_admin_safe())
with check (private.is_admin_safe());

grant select, insert, update, delete on public.cart to authenticated;
grant select, insert, update, delete on public.cart to service_role;

drop policy if exists cart_owner_all on public.cart;

create policy cart_owner_all
on public.cart for all
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

grant select, insert, delete on public.wishlist to authenticated;
grant select, insert, update, delete on public.wishlist to service_role;

drop policy if exists wishlist_owner_all on public.wishlist;

create policy wishlist_owner_all
on public.wishlist for all
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

grant select, insert, update, delete on public.user_profile_entries to authenticated;
grant select, insert, update, delete on public.user_profile_entries to service_role;

drop policy if exists user_profile_entries_owner_all on public.user_profile_entries;

create policy user_profile_entries_owner_all
on public.user_profile_entries for all
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

grant select on public.orders to authenticated;
grant update (status, cancel_reason), delete on public.orders to authenticated;
grant select, insert, update, delete on public.orders to service_role;

drop policy if exists orders_read_owner_or_admin on public.orders;

create policy orders_read_owner_or_admin
on public.orders for select
to authenticated
using (user_id = auth.uid() or private.is_admin_safe());

drop policy if exists orders_admin_update on public.orders;

create policy orders_admin_update
on public.orders for update
to authenticated
using (private.is_admin_safe())
with check (private.is_admin_safe());

drop policy if exists orders_admin_delete_terminal on public.orders;

create policy orders_admin_delete_terminal
on public.orders for delete
to authenticated
using (
  private.is_admin_safe()
  and status in ('delivered', 'cancelled')
);

grant select on public.order_items to authenticated;
grant select, insert, update, delete on public.order_items to service_role;

drop policy if exists order_items_read_owner_or_admin on public.order_items;

create policy order_items_read_owner_or_admin
on public.order_items for select
to authenticated
using (
  private.is_admin_safe()
  or exists (
    select 1
    from public.orders as o
    where o.id = order_items.order_id
      and o.user_id = auth.uid()
  )
);

grant select on public.reviews to anon;
grant select, insert, delete on public.reviews to authenticated;
grant select, insert, update, delete on public.reviews to service_role;

drop policy if exists reviews_public_read on public.reviews;

create policy reviews_public_read
on public.reviews for select
to anon, authenticated
using (true);

drop policy if exists reviews_owner_insert on public.reviews;

create policy reviews_owner_insert
on public.reviews for insert
to authenticated
with check (user_id = auth.uid());

drop policy if exists reviews_owner_delete on public.reviews;

create policy reviews_owner_delete
on public.reviews for delete
to authenticated
using (user_id = auth.uid());

grant select (
  id,
  user_id,
  method_type,
  card_last_four,
  card_holder_name,
  card_type,
  expiry_month,
  expiry_year,
  card_number,
  card_holder,
  card_brand,
  expiry_date,
  is_default,
  is_active,
  created_at,
  updated_at
) on public.payment_methods to authenticated;
grant insert (
  user_id,
  method_type,
  card_last_four,
  card_holder_name,
  card_type,
  expiry_month,
  expiry_year,
  is_default,
  is_active
) on public.payment_methods to authenticated;
grant update (is_default, is_active) on public.payment_methods to authenticated;
grant delete on public.payment_methods to authenticated;
grant select, insert, update, delete on public.payment_methods to service_role;

drop policy if exists payment_methods_owner_all on public.payment_methods;

create policy payment_methods_owner_all
on public.payment_methods for all
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

grant select, insert, update, delete on public.saved_payment_methods to authenticated;

grant select on public.notifications to authenticated;
grant insert, delete on public.notifications to authenticated;
grant update (read_status, read_at) on public.notifications to authenticated;
grant select, insert, update, delete on public.notifications to service_role;

drop policy if exists notifications_owner_read on public.notifications;

create policy notifications_owner_read
on public.notifications for select
to authenticated
using (user_id = auth.uid() or private.is_admin_safe());

drop policy if exists notifications_owner_or_admin_insert on public.notifications;

create policy notifications_owner_or_admin_insert
on public.notifications for insert
to authenticated
with check (user_id = auth.uid() or private.is_admin_safe());

drop policy if exists notifications_owner_or_admin_update on public.notifications;

create policy notifications_owner_or_admin_update
on public.notifications for update
to authenticated
using (user_id = auth.uid() or private.is_admin_safe())
with check (user_id = auth.uid() or private.is_admin_safe());

drop policy if exists notifications_owner_or_admin_delete on public.notifications;

create policy notifications_owner_or_admin_delete
on public.notifications for delete
to authenticated
using (user_id = auth.uid() or private.is_admin_safe());

grant select on public.notification_settings to authenticated;
grant insert (user_id) on public.notification_settings to authenticated;
grant update (
  email_new_order,
  email_order_confirmed,
  email_order_preparing,
  email_order_shipped,
  email_order_delivered,
  email_product_update,
  email_low_stock,
  email_promotional,
  app_new_order,
  app_order_confirmed,
  app_order_preparing,
  app_order_shipped,
  app_order_delivered,
  app_product_update,
  app_low_stock,
  app_promotional,
  push_orders,
  push_promotions,
  email_frequency,
  newsletter_subscribed,
  communication_language
) on public.notification_settings to authenticated;
grant select, insert, update, delete on public.notification_settings to service_role;

drop policy if exists notification_settings_owner_select on public.notification_settings;

create policy notification_settings_owner_select
on public.notification_settings for select
to authenticated
using (user_id = auth.uid());

drop policy if exists notification_settings_owner_insert on public.notification_settings;

create policy notification_settings_owner_insert
on public.notification_settings for insert
to authenticated
with check (user_id = auth.uid());

drop policy if exists notification_settings_owner_update on public.notification_settings;

create policy notification_settings_owner_update
on public.notification_settings for update
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

grant select on public.login_history, public.password_history to authenticated;
grant select, insert on public.login_history, public.password_history to service_role;

drop policy if exists login_history_owner_read on public.login_history;

create policy login_history_owner_read
on public.login_history for select
to authenticated
using (user_id = auth.uid());

drop policy if exists password_history_owner_read on public.password_history;

create policy password_history_owner_read
on public.password_history for select
to authenticated
using (user_id = auth.uid());

grant select, insert on public.auth_logs to service_role;
grant insert on public.verification_logs, public.admin_audit_log, public.audit_logs
  to service_role;

do $$
begin
  if not exists (
    select 1
      from pg_catalog.pg_publication_tables
     where pubname = 'supabase_realtime'
       and schemaname = 'public'
       and tablename = 'orders'
  ) then
    execute 'alter publication supabase_realtime add table public.orders';
  end if;

  if not exists (
    select 1
      from pg_catalog.pg_publication_tables
     where pubname = 'supabase_realtime'
       and schemaname = 'public'
       and tablename = 'notifications'
  ) then
    execute 'alter publication supabase_realtime add table public.notifications';
  end if;
end;
$$;
