-- Hikaru Bouken – RLS AND GRANTS
-- Canonical baseline establishing least-privilege access for application and trusted server roles.
-- Derived from and logically aligned with:
--   supabase/migrations/20261119090400_rls_and_grants.sql
--   supabase/migrations/20261119090500_atomic_checkout.sql
--
-- Security model:
--   • Default deny: all permissions are revoked upfront from all roles.
--   • anon: minimal read-only access to public catalog (products and review author names).
--   • authenticated: scoped access to own data (cart, wishlist, user_profile_entries, payment methods via view, reviews, own notifications/settings, own login/password history).
--   • orders & order_items: customer writes are RESTRICTED; order creation must go through the atomic checkout RPC (create_order_from_cart).
--   • payment_methods: customer access is mediated by public.saved_payment_methods view with write trigger; base table has strict column-level grants only.
--   • service_role: full trusted access for server-side administration and internal workflows.

grant usage on schema private to authenticated, service_role;
grant usage on schema private to anon;

-- =====================================================
-- SECTION 1 – REVOKE ALL PERMISSIONS UPFRONT (DEFAULT DENY)
-- =====================================================

revoke all on table
  public.users,
  public.products,
  public.orders,
  public.order_items,
  public.cart,
  public.wishlist,
  public.user_profile_entries,
  public.reviews,
  public.payment_methods,
  public.notifications,
  public.notification_settings,
  public.login_history,
  public.password_history,
  public.auth_logs,
  public.admin_audit_log,
  public.saved_payment_methods,
  public.inventory_movements,
  public.inventory_alert_settings,
  public.inventory_alert_states,
  public.payment_transactions,
  public.integration_jobs,
  public.integration_dead_letter_queue
from public, anon, authenticated, service_role;

-- =====================================================
-- SECTION 2 – ENABLE ROW LEVEL SECURITY
-- =====================================================

alter table public.users                 enable row level security;
alter table public.products              enable row level security;
alter table public.orders                enable row level security;
alter table public.order_items           enable row level security;
alter table public.cart                  enable row level security;
alter table public.wishlist              enable row level security;
alter table public.user_profile_entries  enable row level security;
alter table public.reviews               enable row level security;
alter table public.payment_methods       enable row level security;
alter table public.notifications         enable row level security;
alter table public.notification_settings enable row level security;
alter table public.login_history         enable row level security;
alter table public.password_history      enable row level security;
alter table public.auth_logs             enable row level security;
alter table public.admin_audit_log       enable row level security;
alter table public.inventory_movements           enable row level security;
alter table public.inventory_alert_settings      enable row level security;
alter table public.inventory_alert_states        enable row level security;
alter table public.payment_transactions          enable row level security;
alter table public.integration_jobs              enable row level security;
alter table public.integration_dead_letter_queue enable row level security;

-- =====================================================
-- SECTION 3 – USERS
-- =====================================================

revoke select (id, name) on public.users from PUBLIC, anon;

grant select on public.users to authenticated, service_role;

revoke all on public.review_authors
from PUBLIC, anon, authenticated, service_role;

grant select on public.review_authors
to anon, authenticated;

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

drop policy if exists "users_read_self_or_admin" on public.users;
drop policy if exists "users_read_own_profile" on public.users;
create policy "users_read_self_or_admin"
on public.users for select to authenticated
using (id = (select auth.uid()) or (select private.is_admin_safe()));

drop policy if exists "users_public_review_names" on public.users;
drop policy if exists "users_update_self" on public.users;
drop policy if exists "users_update_own_profile" on public.users;
create policy "users_update_self"
on public.users for update to authenticated
using (id = (select auth.uid()) or (select private.is_admin_safe()))
with check (id = (select auth.uid()) or (select private.is_admin_safe()));

drop policy if exists "admin_all_users" on public.users;
drop policy if exists "users_admin_insert" on public.users;
create policy "users_admin_insert"
on public.users for insert to authenticated
with check ((select private.is_admin_safe()));

drop policy if exists "users_admin_delete" on public.users;
create policy "users_admin_delete"
on public.users for delete to authenticated
using ((select private.is_admin_safe()));

drop policy if exists "service_role_users" on public.users;
create policy "service_role_users"
on public.users for all to service_role using (true) with check (true);

-- =====================================================
-- SECTION 4 – PRODUCTS & CATEGORIES
-- =====================================================

grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;
grant select, insert, update, delete on public.products to service_role;

drop policy if exists "products_read_active" on public.products;
drop policy if exists "products_public_read" on public.products;
create policy "products_read_active"
on public.products for select to anon using (is_active = true);

drop policy if exists "products_read_active_or_admin" on public.products;
create policy "products_read_active_or_admin"
on public.products for select to authenticated
using (is_active = true or (select private.is_admin_safe()));

drop policy if exists "products_admin_manage" on public.products;
drop policy if exists "admin_all_products" on public.products;
drop policy if exists "products_admin_insert" on public.products;
create policy "products_admin_insert"
on public.products for insert to authenticated with check ((select private.is_admin_safe()));

drop policy if exists "products_admin_update" on public.products;
create policy "products_admin_update"
on public.products for update to authenticated using ((select private.is_admin_safe())) with check ((select private.is_admin_safe()));

drop policy if exists "products_admin_delete" on public.products;
create policy "products_admin_delete"
on public.products for delete to authenticated using ((select private.is_admin_safe()));

drop policy if exists "service_role_products" on public.products;
create policy "service_role_products"
on public.products for all to service_role using (true) with check (true);

-- =====================================================
-- SECTION 5 – CART & WISHLIST
-- =====================================================

grant select, insert, update, delete on public.cart to authenticated;
grant select, insert, update, delete on public.cart to service_role;

drop policy if exists "cart_owner_all" on public.cart;
drop policy if exists "cart_own"       on public.cart;
create policy "cart_owner_all"
on public.cart for all
to authenticated
using      (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

drop policy if exists "service_role_cart" on public.cart;
create policy "service_role_cart"
on public.cart for all
to service_role
using      (true)
with check (true);

grant select, insert, delete on public.wishlist to authenticated;
grant select, insert, update, delete on public.wishlist to service_role;

drop policy if exists "wishlist_owner_all" on public.wishlist;
drop policy if exists "wishlist_own"       on public.wishlist;
create policy "wishlist_owner_all"
on public.wishlist for all
to authenticated
using      (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

drop policy if exists "service_role_wishlist" on public.wishlist;
create policy "service_role_wishlist"
on public.wishlist for all
to service_role
using      (true)
with check (true);

-- =====================================================
-- SECTION 6 – USER PROFILE ENTRIES
-- =====================================================

grant select, insert, update, delete on public.user_profile_entries to authenticated;
grant select, insert, update, delete on public.user_profile_entries to service_role;

drop policy if exists "user_profile_entries_owner_all" on public.user_profile_entries;
create policy "user_profile_entries_owner_all"
on public.user_profile_entries for all
to authenticated
using      (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

drop policy if exists "service_role_user_profile_entries" on public.user_profile_entries;
create policy "service_role_user_profile_entries"
on public.user_profile_entries for all
to service_role
using      (true)
with check (true);

-- =====================================================
-- SECTION 7 – ORDERS & ORDER ITEMS
-- Customer order writes are RESTRICTED.
-- Order creation occurs exclusively through the create_order_from_cart RPC.
-- Customers may only update cancellation requests via request_order_cancellation RPC.
-- =====================================================

grant select on public.orders to authenticated;
grant update (status, cancel_reason), delete on public.orders to authenticated;
grant select, insert, update, delete on public.orders to service_role;

drop policy if exists "orders_read_owner_or_admin" on public.orders;
drop policy if exists "orders_read_own"            on public.orders;
create policy "orders_read_owner_or_admin"
on public.orders for select
to authenticated
using (user_id = (select auth.uid()) or (select private.is_admin_safe()));

drop policy if exists "orders_admin_update" on public.orders;
create policy "orders_admin_update"
on public.orders for update
to authenticated
using      ((select private.is_admin_safe()))
with check ((select private.is_admin_safe()));

drop policy if exists "orders_admin_delete_terminal" on public.orders;
create policy "orders_admin_delete_terminal"
on public.orders for delete
to authenticated
using (
  (select private.is_admin_safe())
  and status in ('delivered', 'cancelled')
);

drop policy if exists "service_role_orders" on public.orders;
create policy "service_role_orders"
on public.orders for all
to service_role
using      (true)
with check (true);

grant select on public.order_items to authenticated;
grant select, insert, update, delete on public.order_items to service_role;

drop policy if exists "order_items_read_owner_or_admin" on public.order_items;
drop policy if exists "order_items_read_own"            on public.order_items;
create policy "order_items_read_owner_or_admin"
on public.order_items for select
to authenticated
using (
  (select private.is_admin_safe())
  or exists (
    select 1
    from public.orders as o
    where o.id = order_items.order_id
      and o.user_id = (select auth.uid())
  )
);

drop policy if exists "service_role_order_items" on public.order_items;
create policy "service_role_order_items"
on public.order_items for all
to service_role
using      (true)
with check (true);

-- =====================================================
-- SECTION 8 – REVIEWS
-- =====================================================

grant select on public.reviews to anon;
grant select, insert, delete on public.reviews to authenticated;
grant update (rating, comment, is_anonymous) on public.reviews to authenticated;
grant select, insert, update, delete on public.reviews to service_role;

drop policy if exists "reviews_public_read" on public.reviews;
create policy "reviews_public_read"
on public.reviews for select
to anon, authenticated
using (true);

drop policy if exists "reviews_owner_insert" on public.reviews;
create policy "reviews_owner_insert"
on public.reviews for insert
to authenticated
with check (user_id = (select auth.uid()));

drop policy if exists "reviews_owner_update" on public.reviews;
create policy "reviews_owner_update"
on public.reviews for update
to authenticated
using (
  user_id = (select auth.uid())
  and created_at >= now() - interval '24 hours'
)
with check (
  user_id = (select auth.uid())
  and created_at >= now() - interval '24 hours'
);

drop policy if exists "reviews_owner_delete" on public.reviews;
create policy "reviews_owner_delete"
on public.reviews for delete
to authenticated
using (
  user_id = (select auth.uid())
  and created_at >= now() - interval '24 hours'
);

drop policy if exists "service_role_reviews" on public.reviews;
create policy "service_role_reviews"
on public.reviews for all
to service_role
using      (true)
with check (true);

-- =====================================================
-- SECTION 9 – PAYMENT METHODS & SAVED_PAYMENT_METHODS VIEW
-- Customer interaction is mediated through the saved_payment_methods view.
-- The base table grants only safe columns; no PAN/CVV exists or is accessible.
-- Admin access to payment methods is intentionally omitted (least privilege).
-- =====================================================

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

drop policy if exists "payment_methods_owner_all"      on public.payment_methods;
drop policy if exists "payment_methods_own"            on public.payment_methods;
drop policy if exists "admin_read_payment_methods"     on public.payment_methods;
create policy "payment_methods_owner_all"
on public.payment_methods for all
to authenticated
using      (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

drop policy if exists "service_role_payment_methods" on public.payment_methods;
create policy "service_role_payment_methods"
on public.payment_methods for all
to service_role
using      (true)
with check (true);

-- Compatibility view grants
grant select, insert, update, delete on public.saved_payment_methods to authenticated;
grant select, insert, update, delete on public.saved_payment_methods to service_role;

-- =====================================================
-- SECTION 10 – NOTIFICATIONS & NOTIFICATION SETTINGS
-- =====================================================

grant select on public.notifications to authenticated;
grant insert, delete on public.notifications to authenticated;
grant update (read_status, read_at) on public.notifications to authenticated;
grant select, insert, update, delete on public.notifications to service_role;

drop policy if exists "notifications_owner_read"              on public.notifications;
drop policy if exists "notifications_own"                     on public.notifications;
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
using      (user_id = (select auth.uid()) or (select private.is_admin_safe()))
with check (user_id = (select auth.uid()) or (select private.is_admin_safe()));

drop policy if exists "notifications_owner_or_admin_delete" on public.notifications;
create policy "notifications_owner_or_admin_delete"
on public.notifications for delete
to authenticated
using (user_id = (select auth.uid()) or (select private.is_admin_safe()));

drop policy if exists "service_role_notifications" on public.notifications;
create policy "service_role_notifications"
on public.notifications for all
to service_role
using      (true)
with check (true);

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

drop policy if exists "notification_settings_owner_select" on public.notification_settings;
drop policy if exists "notification_settings_own"          on public.notification_settings;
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
using      (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

drop policy if exists "service_role_notification_settings" on public.notification_settings;
create policy "service_role_notification_settings"
on public.notification_settings for all
to service_role
using      (true)
with check (true);

-- =====================================================
-- SECTION 11 – LOGIN & PASSWORD HISTORY
-- =====================================================

grant select on public.login_history, public.password_history to authenticated;
grant select, insert on public.login_history, public.password_history to service_role;

drop policy if exists "login_history_owner_read"                on public.login_history;
drop policy if exists "Users can view their own login history"   on public.login_history;
create policy "login_history_owner_read"
on public.login_history for select
to authenticated
using (user_id = (select auth.uid()));

drop policy if exists "service_role_login_history"             on public.login_history;
drop policy if exists "Service role can view login history"    on public.login_history;
drop policy if exists "Service role can insert login history"  on public.login_history;
create policy "service_role_login_history"
on public.login_history for all
to service_role
using      (true)
with check (true);

drop policy if exists "password_history_owner_read"                on public.password_history;
drop policy if exists "Users can view their own password history"   on public.password_history;
create policy "password_history_owner_read"
on public.password_history for select
to authenticated
using (user_id = (select auth.uid()));

drop policy if exists "service_role_password_history"             on public.password_history;
drop policy if exists "Service role can view password history"    on public.password_history;
drop policy if exists "Service role can insert password history"  on public.password_history;
create policy "service_role_password_history"
on public.password_history for all
to service_role
using      (true)
with check (true);

-- =====================================================
-- SECTION 13 – AUDIT, LOGS, & USER SESSIONS
-- User activity logs are strictly service_role or admin readable.
-- Authenticated users have no write access to audit/log tables.
-- =====================================================

grant select, insert on public.auth_logs to service_role;
grant insert on public.admin_audit_log to service_role;

drop policy if exists "auth_logs_admin_read" on public.auth_logs;
drop policy if exists "admin_read_auth_logs" on public.auth_logs;
create policy "auth_logs_admin_read"
on public.auth_logs for select
to authenticated
using ((select private.is_admin_safe()));

drop policy if exists "service_role_auth_logs" on public.auth_logs;
create policy "service_role_auth_logs"
on public.auth_logs for all
to service_role
using      (true)
with check (true);

drop policy if exists "admin_audit_log_admin_read" on public.admin_audit_log;
drop policy if exists "admin_read_audit_logs"      on public.admin_audit_log;
create policy "admin_audit_log_admin_read"
on public.admin_audit_log for select
to authenticated
using ((select private.is_admin_safe()));

drop policy if exists "service_role_admin_audit_log" on public.admin_audit_log;
drop policy if exists "service_role_audit_log"       on public.admin_audit_log;
create policy "service_role_admin_audit_log"
on public.admin_audit_log for all
to service_role
using      (true)
with check (true);

-- =====================================================
-- SECTION 14 – SCHEMA USAGE & POSTGREST CACHE
-- =====================================================

grant usage on schema public to service_role, authenticated, anon;

-- Permit catalog search to resolve pg_trgm functions.
grant usage on schema extensions to anon, authenticated, service_role;

-- =====================================================
-- SECTION 13B – INVENTORY LEDGER, PAYMENTS & INTEGRATION QUEUE
-- =====================================================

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

notify pgrst, 'reload schema';
-- =====================================================
-- SECTION 15 - REALTIME PUBLICATION
-- Consolidated from the former standalone Realtime publication file.
-- Only actively subscribed tables are added; never drop or
-- recreate the Supabase-managed publication.
-- =====================================================
-- =====================================================
-- 04_REALTIME_PUBLICATION.SQL
-- Hikaru Bouken – Supabase / PostgreSQL
-- =====================================================
-- Purpose: Ensure the expected tables are members of supabase_realtime.
-- Only tables actively subscribed to by the client (orders, notifications)
-- are published. This minimizes WAL replication overhead.
-- Safe to re-run: creates the publication only when absent and adds only
-- missing tables. NEVER drops/recreates the Supabase-managed publication.
-- Run after 01_schema_indexes.sql.
-- =====================================================

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_publication
    WHERE pubname = 'supabase_realtime'
  ) THEN
    EXECUTE 'CREATE PUBLICATION supabase_realtime';
  END IF;
END;
$$;

DO $$
DECLARE
  v_table text;
BEGIN
  FOREACH v_table IN ARRAY ARRAY[
    'orders',
    'notifications'
  ] LOOP
    IF to_regclass(format('%I.%I', 'public', v_table)) IS NOT NULL
       AND NOT EXISTS (
         SELECT 1
         FROM pg_catalog.pg_publication_tables
         WHERE pubname = 'supabase_realtime'
           AND schemaname = 'public'
           AND tablename = v_table
       ) THEN
      EXECUTE format(
        'ALTER PUBLICATION supabase_realtime ADD TABLE %I.%I',
        'public', v_table
      );
    END IF;
  END LOOP;
END;
$$;
