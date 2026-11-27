-- Resolve Supabase linter 0003_auth_rls_initplan & 0001_unindexed_foreign_keys

create index if not exists idx_cart_product_id on public.cart (product_id);
create index if not exists idx_wishlist_product_id on public.wishlist (product_id);
create index if not exists idx_auth_logs_user_id on public.auth_logs (user_id);

alter policy "users_read_self_or_admin" on public.users
  using (id = (select auth.uid()) or private.is_admin_safe());

alter policy "users_update_self" on public.users
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

alter policy "cart_owner_all" on public.cart
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

alter policy "wishlist_owner_all" on public.wishlist
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

alter policy "user_profile_entries_owner_all" on public.user_profile_entries
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

alter policy "orders_read_owner_or_admin" on public.orders
  using (user_id = (select auth.uid()) or private.is_admin_safe());

alter policy "order_items_read_owner_or_admin" on public.order_items
  using (
    exists (
      select 1 from public.orders o
      where o.id = order_items.order_id
        and (o.user_id = (select auth.uid()) or private.is_admin_safe())
    )
  );

alter policy "reviews_owner_insert" on public.reviews
  with check (user_id = (select auth.uid()));

alter policy "reviews_owner_update" on public.reviews
  using (user_id = (select auth.uid()) and created_at >= now() - interval '24 hours')
  with check (user_id = (select auth.uid()) and created_at >= now() - interval '24 hours');

alter policy "reviews_owner_delete" on public.reviews
  using (user_id = (select auth.uid()) and created_at >= now() - interval '24 hours');

alter policy "payment_methods_owner_all" on public.payment_methods
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

alter policy "notifications_owner_read" on public.notifications
  using (user_id = (select auth.uid()) or private.is_admin_safe());

alter policy "notifications_owner_or_admin_insert" on public.notifications
  with check (user_id = (select auth.uid()) or private.is_admin_safe());

alter policy "notifications_owner_or_admin_update" on public.notifications
  using (user_id = (select auth.uid()) or private.is_admin_safe())
  with check (user_id = (select auth.uid()) or private.is_admin_safe());

alter policy "notifications_owner_or_admin_delete" on public.notifications
  using (user_id = (select auth.uid()) or private.is_admin_safe());

alter policy "notification_settings_owner_select" on public.notification_settings
  using (user_id = (select auth.uid()));

alter policy "notification_settings_owner_insert" on public.notification_settings
  with check (user_id = (select auth.uid()));

alter policy "notification_settings_owner_update" on public.notification_settings
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

alter policy "login_history_owner_read" on public.login_history
  using (user_id = (select auth.uid()));

alter policy "password_history_owner_read" on public.password_history
  using (user_id = (select auth.uid()));

alter policy "coupon_usage_owner" on public.coupon_usage
  using (user_id = (select auth.uid()) or private.is_admin_safe())
  with check (user_id = (select auth.uid()));

alter policy "user_sessions_owner_all" on public.user_sessions
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));