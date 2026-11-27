begin;

-- Fix Supabase Linter findings:
-- 1. 0010_security_definer_view (public.review_authors -> security_invoker = true)
-- 2. 0003_auth_rls_initplan (wrap auth.uid() in (select auth.uid()))
-- 3. 0006_multiple_permissive_policies (separate admin write policies from SELECT)
-- 4. 0001_unindexed_foreign_keys (add covering FK indexes)

-- ============================================================================
-- 1. SECURITY INVOKER VIEW FOR PUBLIC REVIEW AUTHORS
-- ============================================================================
create or replace view public.review_authors
with (security_invoker = true, security_barrier = true)
as
select authors.id, authors.name
from private.get_public_review_authors() as authors;

revoke all on table public.review_authors from public, anon, authenticated, service_role;
grant select on table public.review_authors to anon, authenticated;

-- ============================================================================
-- 2. COVERING INDEXES FOR UNINDEXED FOREIGN KEYS
-- ============================================================================
create index if not exists idx_auth_logs_user_id on public.auth_logs (user_id);
create index if not exists idx_cart_product_id on public.cart (product_id);
create index if not exists idx_wishlist_product_id on public.wishlist (product_id);

-- ============================================================================
-- 3. OPTIMIZE RLS POLICIES (INITPLAN + SINGLE PERMISSIVE POLICY PER ACTION)
-- ============================================================================

-- public.users (eliminate overlap between admin_all_users and read/update policies)
drop policy if exists "admin_all_users" on public.users;
drop policy if exists "users_read_self_or_admin" on public.users;
create policy "users_read_self_or_admin"
on public.users for select
to authenticated
using (id = (select auth.uid()) or (select private.is_admin_safe()));

drop policy if exists "users_update_self" on public.users;
create policy "users_update_self"
on public.users for update
to authenticated
using (id = (select auth.uid()) or (select private.is_admin_safe()))
with check (id = (select auth.uid()) or (select private.is_admin_safe()));

drop policy if exists "users_admin_insert" on public.users;
create policy "users_admin_insert"
on public.users for insert
to authenticated
with check ((select private.is_admin_safe()));

drop policy if exists "users_admin_delete" on public.users;
create policy "users_admin_delete"
on public.users for delete
to authenticated
using ((select private.is_admin_safe()));

-- public.products (keep single SELECT policy for authenticated, split admin writes)
drop policy if exists "products_read_active" on public.products;
create policy "products_read_active"
on public.products for select
to anon
using (is_active = true);

drop policy if exists "products_read_active_or_admin" on public.products;
create policy "products_read_active_or_admin"
on public.products for select
to authenticated
using (is_active = true or (select private.is_admin_safe()));
drop policy if exists "products_admin_manage" on public.products;
drop policy if exists "products_admin_insert" on public.products;
create policy "products_admin_insert"
on public.products for insert
to authenticated
with check ((select private.is_admin_safe()));

drop policy if exists "products_admin_update" on public.products;
create policy "products_admin_update"
on public.products for update
to authenticated
using ((select private.is_admin_safe()))
with check ((select private.is_admin_safe()));

drop policy if exists "products_admin_delete" on public.products;
create policy "products_admin_delete"
on public.products for delete
to authenticated
using ((select private.is_admin_safe()));

-- public.categories (split admin writes from public SELECT)
drop policy if exists "categories_admin_manage" on public.categories;
drop policy if exists "categories_admin_insert" on public.categories;
create policy "categories_admin_insert"
on public.categories for insert
to authenticated
with check ((select private.is_admin_safe()));

drop policy if exists "categories_admin_update" on public.categories;
create policy "categories_admin_update"
on public.categories for update
to authenticated
using ((select private.is_admin_safe()))
with check ((select private.is_admin_safe()));

drop policy if exists "categories_admin_delete" on public.categories;
create policy "categories_admin_delete"
on public.categories for delete
to authenticated
using ((select private.is_admin_safe()));

-- public.coupons (split admin writes from public SELECT)
drop policy if exists "coupons_public_read" on public.coupons;
create policy "coupons_public_read"
on public.coupons for select to anon using (status = 'active');
drop policy if exists "coupons_read_active_or_admin" on public.coupons;
create policy "coupons_read_active_or_admin"
on public.coupons for select to authenticated
using (status = 'active' or (select private.is_admin_safe()));
drop policy if exists "coupons_admin_manage" on public.coupons;
drop policy if exists "coupons_admin_insert" on public.coupons;
create policy "coupons_admin_insert"
on public.coupons for insert
to authenticated
with check ((select private.is_admin_safe()));

drop policy if exists "coupons_admin_update" on public.coupons;
create policy "coupons_admin_update"
on public.coupons for update
to authenticated
using ((select private.is_admin_safe()))
with check ((select private.is_admin_safe()));

drop policy if exists "coupons_admin_delete" on public.coupons;
create policy "coupons_admin_delete"
on public.coupons for delete
to authenticated
using ((select private.is_admin_safe()));

-- public.shipping_methods (split admin writes from public SELECT)
drop policy if exists "shipping_methods_public_read" on public.shipping_methods;
create policy "shipping_methods_public_read"
on public.shipping_methods for select to anon using (is_active = true);
drop policy if exists "shipping_methods_read_active_or_admin" on public.shipping_methods;
create policy "shipping_methods_read_active_or_admin"
on public.shipping_methods for select to authenticated
using (is_active = true or (select private.is_admin_safe()));
drop policy if exists "shipping_methods_admin_manage" on public.shipping_methods;
drop policy if exists "shipping_methods_admin_insert" on public.shipping_methods;
create policy "shipping_methods_admin_insert"
on public.shipping_methods for insert
to authenticated
with check ((select private.is_admin_safe()));

drop policy if exists "shipping_methods_admin_update" on public.shipping_methods;
create policy "shipping_methods_admin_update"
on public.shipping_methods for update
to authenticated
using ((select private.is_admin_safe()))
with check ((select private.is_admin_safe()));

drop policy if exists "shipping_methods_admin_delete" on public.shipping_methods;
create policy "shipping_methods_admin_delete"
on public.shipping_methods for delete
to authenticated
using ((select private.is_admin_safe()));

-- public.cart
drop policy if exists "cart_owner_all" on public.cart;
create policy "cart_owner_all"
on public.cart for all
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

-- public.wishlist
drop policy if exists "wishlist_owner_all" on public.wishlist;
create policy "wishlist_owner_all"
on public.wishlist for all
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

-- public.user_profile_entries
drop policy if exists "user_profile_entries_owner_all" on public.user_profile_entries;
create policy "user_profile_entries_owner_all"
on public.user_profile_entries for all
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

-- public.orders
drop policy if exists "orders_read_owner_or_admin" on public.orders;
create policy "orders_read_owner_or_admin"
on public.orders for select
to authenticated
using (user_id = (select auth.uid()) or (select private.is_admin_safe()));

-- public.order_items
drop policy if exists "order_items_read_owner_or_admin" on public.order_items;
create policy "order_items_read_owner_or_admin"
on public.order_items for select
to authenticated
using (
  exists (
    select 1
    from public.orders o
    where o.id = order_items.order_id
      and (o.user_id = (select auth.uid()) or (select private.is_admin_safe()))
  )
);

-- public.reviews
drop policy if exists "reviews_owner_insert" on public.reviews;
create policy "reviews_owner_insert"
on public.reviews for insert
to authenticated
with check (user_id = (select auth.uid()));

drop policy if exists "reviews_owner_update" on public.reviews;
create policy "reviews_owner_update"
on public.reviews for update
to authenticated
using (user_id = (select auth.uid()) and created_at >= now() - interval '24 hours')
with check (user_id = (select auth.uid()) and created_at >= now() - interval '24 hours');

drop policy if exists "reviews_owner_delete" on public.reviews;
create policy "reviews_owner_delete"
on public.reviews for delete
to authenticated
using (user_id = (select auth.uid()) and created_at >= now() - interval '24 hours');

-- public.payment_methods
drop policy if exists "payment_methods_owner_all" on public.payment_methods;
create policy "payment_methods_owner_all"
on public.payment_methods for all
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

-- public.notifications
drop policy if exists "notifications_owner_read" on public.notifications;
create policy "notifications_owner_read"
on public.notifications for select
to authenticated
using (user_id = (select auth.uid()) or (select private.is_admin_safe()));

drop policy if exists "notifications_owner_or_admin_insert" on public.notifications;
create policy "notifications_owner_or_admin_insert"
on public.notifications for insert
to authenticated
with check (user_id = (select auth.uid()) or (select private.is_admin_safe()));

drop policy if exists "notifications_owner_or_admin_update" on public.notifications;
create policy "notifications_owner_or_admin_update"
on public.notifications for update
to authenticated
using (user_id = (select auth.uid()) or (select private.is_admin_safe()))
with check (user_id = (select auth.uid()) or (select private.is_admin_safe()));

drop policy if exists "notifications_owner_or_admin_delete" on public.notifications;
create policy "notifications_owner_or_admin_delete"
on public.notifications for delete
to authenticated
using (user_id = (select auth.uid()) or (select private.is_admin_safe()));

-- public.notification_settings
drop policy if exists "notification_settings_owner_select" on public.notification_settings;
create policy "notification_settings_owner_select"
on public.notification_settings for select
to authenticated
using (user_id = (select auth.uid()));

drop policy if exists "notification_settings_owner_insert" on public.notification_settings;
create policy "notification_settings_owner_insert"
on public.notification_settings for insert
to authenticated
with check (user_id = (select auth.uid()));

drop policy if exists "notification_settings_owner_update" on public.notification_settings;
create policy "notification_settings_owner_update"
on public.notification_settings for update
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

-- public.login_history
drop policy if exists "login_history_owner_read" on public.login_history;
create policy "login_history_owner_read"
on public.login_history for select
to authenticated
using (user_id = (select auth.uid()));

-- public.password_history
drop policy if exists "password_history_owner_read" on public.password_history;
create policy "password_history_owner_read"
on public.password_history for select
to authenticated
using (user_id = (select auth.uid()));

-- public.coupon_usage
drop policy if exists "coupon_usage_owner" on public.coupon_usage;
create policy "coupon_usage_owner"
on public.coupon_usage for all
to authenticated
using (user_id = (select auth.uid()) or (select private.is_admin_safe()))
with check (user_id = (select auth.uid()) or (select private.is_admin_safe()));

-- public.user_sessions
drop policy if exists "user_sessions_owner_all" on public.user_sessions;
create policy "user_sessions_owner_all"
on public.user_sessions for all
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

-- ============================================================================
-- 4. PUBLIC INVOKER RPC FACADES, PRIVILEGED IMPLEMENTATIONS IN PRIVATE
-- ============================================================================
alter function public.create_order_from_cart(text, text, text, text, text, text, uuid)
  set schema private;
alter function private.create_order_from_cart(text, text, text, text, text, text, uuid)
  rename to create_order_from_cart_impl;
alter function public.request_order_cancellation(uuid, text)
  set schema private;
alter function private.request_order_cancellation(uuid, text)
  rename to request_order_cancellation_impl;

alter function private.create_order_from_cart_impl(text, text, text, text, text, text, uuid) owner to postgres;
alter function private.request_order_cancellation_impl(uuid, text) owner to postgres;

create or replace function public.create_order_from_cart(
  p_order_number text, p_payment_method text, p_shipping_method text,
  p_carrier text, p_shipping_address text, p_notes text, p_idempotency_key uuid
)
returns jsonb language sql security invoker
set search_path = pg_catalog, pg_temp
as $function$
  select private.create_order_from_cart_impl(
    p_order_number, p_payment_method, p_shipping_method, p_carrier,
    p_shipping_address, p_notes, p_idempotency_key
  );
$function$;

create or replace function public.request_order_cancellation(p_order_id uuid, p_reason text)
returns boolean language sql security invoker
set search_path = pg_catalog, pg_temp
as $function$
  select private.request_order_cancellation_impl(p_order_id, p_reason);
$function$;

alter function public.create_order_from_cart(text, text, text, text, text, text, uuid) owner to postgres;
alter function public.request_order_cancellation(uuid, text) owner to postgres;

revoke all on function private.create_order_from_cart_impl(text, text, text, text, text, text, uuid)
  from public, anon, authenticated, service_role;
revoke all on function private.request_order_cancellation_impl(uuid, text)
  from public, anon, authenticated, service_role;
grant execute on function private.create_order_from_cart_impl(text, text, text, text, text, text, uuid) to authenticated;
grant execute on function private.request_order_cancellation_impl(uuid, text) to authenticated;
revoke all on function public.create_order_from_cart(text, text, text, text, text, text, uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.request_order_cancellation(uuid, text)
  from public, anon, authenticated, service_role;
grant execute on function public.create_order_from_cart(text, text, text, text, text, text, uuid) to authenticated;
grant execute on function public.request_order_cancellation(uuid, text) to authenticated;
commit;
