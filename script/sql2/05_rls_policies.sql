-- =====================================================
-- 05_RLS_POLICIES.SQL
-- Hikaru Bouken – E-Commerce System
-- =====================================================
-- Purpose : Row-Level Security for all public tables
-- Run order: 5th – after 04_functions_triggers_grants.sql
-- Idempotent: YES (DROP IF EXISTS before every CREATE POLICY)
-- =====================================================
-- Strategy:
--   anon         → read-only on truly public data (products, categories, shipping)
--   authenticated → own rows only; admin role gets broader access
--   service_role  → full bypass (backend operations)
-- =====================================================

-- =====================================================
-- ENABLE RLS (idempotent)
-- =====================================================

alter table public.users                 enable row level security;
alter table public.products              enable row level security;
alter table public.categories            enable row level security;
alter table public.orders                enable row level security;
alter table public.order_items           enable row level security;
alter table public.cart                  enable row level security;
alter table public.wishlist              enable row level security;
alter table public.reviews               enable row level security;
alter table public.coupons               enable row level security;
alter table public.coupon_usage          enable row level security;
alter table public.shipping_methods      enable row level security;
alter table public.notifications         enable row level security;
alter table public.notification_settings enable row level security;
alter table public.auth_logs             enable row level security;
alter table public.user_sessions         enable row level security;
alter table public.admin_audit_log       enable row level security;
alter table public.verification_logs     enable row level security;
alter table public.payment_methods       enable row level security;
alter table public.login_history         enable row level security;
alter table public.password_history      enable row level security;

-- =====================================================
-- USERS
-- =====================================================

drop policy if exists "users_read_own_profile"  on public.users;
drop policy if exists "users_update_own_profile" on public.users;
drop policy if exists "admin_all_users"          on public.users;
drop policy if exists "service_role_users"       on public.users;
-- legacy names
drop policy if exists "users_read_all_profiles"  on public.users;
drop policy if exists "admin_read_all_users"     on public.users;
drop policy if exists "admin_update_users"       on public.users;
drop policy if exists "service_role_users_all"   on public.users;
drop policy if exists "admin_full_access_users"  on public.users;
drop policy if exists "users_own_profile"        on public.users;
drop policy if exists "users_own_update"         on public.users;

create policy "users_read_own_profile"
on public.users for select
to authenticated
using (auth.uid() = id);

create policy "users_update_own_profile"
on public.users for update
to authenticated
using  (auth.uid() = id)
with check (
  auth.uid() = id
  -- prevent self-promotion; role must stay the same
  and role = (select role from public.users where id = auth.uid())
);

create policy "admin_all_users"
on public.users for all
to authenticated
using      (private.is_admin_safe())
with check (private.is_admin_safe());

create policy "service_role_users"
on public.users for all
to service_role
using      (true)
with check (true);

-- =====================================================
-- PRODUCTS
-- =====================================================

drop policy if exists "products_public_read"          on public.products;
drop policy if exists "products_read_active_anonymous" on public.products;
drop policy if exists "products_read_active"          on public.products;
drop policy if exists "admin_all_products"            on public.products;
drop policy if exists "service_role_products"         on public.products;
-- legacy
drop policy if exists "admin_read_all_products"  on public.products;
drop policy if exists "admin_create_products"    on public.products;
drop policy if exists "admin_update_products"    on public.products;
drop policy if exists "admin_delete_products"    on public.products;
drop policy if exists "service_role_products_all" on public.products;
drop policy if exists "products_admin_full"      on public.products;

create policy "products_public_read"
on public.products for select
using (is_active = true);        -- anon + authenticated can read active products

create policy "admin_all_products"
on public.products for all
to authenticated
using      (private.is_admin_safe())
with check (private.is_admin_safe());

create policy "service_role_products"
on public.products for all
to service_role
using      (true)
with check (true);

-- =====================================================
-- CATEGORIES
-- =====================================================

drop policy if exists "categories_public_read"   on public.categories;
drop policy if exists "admin_all_categories"     on public.categories;
drop policy if exists "service_role_categories"  on public.categories;
-- legacy
drop policy if exists "categories_read"           on public.categories;
drop policy if exists "admin_insert_categories"   on public.categories;
drop policy if exists "admin_update_categories"   on public.categories;
drop policy if exists "admin_delete_categories"   on public.categories;
drop policy if exists "service_role_categories_all" on public.categories;

create policy "categories_public_read"
on public.categories for select
using (true);

create policy "admin_all_categories"
on public.categories for all
to authenticated
using      (private.is_admin_safe())
with check (private.is_admin_safe());

create policy "service_role_categories"
on public.categories for all
to service_role
using      (true)
with check (true);

-- =====================================================
-- ORDERS
-- =====================================================

drop policy if exists "orders_own"            on public.orders;
drop policy if exists "orders_admin"          on public.orders;
drop policy if exists "service_role_orders"   on public.orders;
-- legacy
drop policy if exists "users_read_own_orders"   on public.orders;
drop policy if exists "users_create_own_orders" on public.orders;
drop policy if exists "users_update_own_orders" on public.orders;
drop policy if exists "admin_read_all_orders"   on public.orders;
drop policy if exists "admin_update_orders"     on public.orders;
drop policy if exists "service_role_orders_all" on public.orders;
drop policy if exists "orders_user_access"      on public.orders;
drop policy if exists "orders_admin_access"     on public.orders;
drop policy if exists "admin_all_orders"        on public.orders;

create policy "orders_own"
on public.orders for all
to authenticated
using      (user_id = auth.uid())
with check (user_id = auth.uid());

create policy "orders_admin"
on public.orders for all
to authenticated
using      (private.is_admin_safe())
with check (private.is_admin_safe());

create policy "service_role_orders"
on public.orders for all
to service_role
using      (true)
with check (true);

-- =====================================================
-- ORDER ITEMS
-- =====================================================

drop policy if exists "order_items_own"            on public.order_items;
drop policy if exists "order_items_admin"          on public.order_items;
drop policy if exists "service_role_order_items"   on public.order_items;
-- legacy
drop policy if exists "users_read_own_order_items"   on public.order_items;
drop policy if exists "users_create_own_order_items" on public.order_items;
drop policy if exists "admin_read_all_order_items"   on public.order_items;
drop policy if exists "service_role_order_items_all" on public.order_items;
drop policy if exists "order_items_user_access"      on public.order_items;
drop policy if exists "order_items_admin_access"     on public.order_items;

create policy "order_items_own"
on public.order_items for all
to authenticated
using (
  exists (
    select 1 from public.orders
    where orders.id = order_items.order_id
      and orders.user_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.orders
    where orders.id = order_items.order_id
      and orders.user_id = auth.uid()
  )
);

create policy "order_items_admin"
on public.order_items for all
to authenticated
using      (private.is_admin_safe())
with check (private.is_admin_safe());

create policy "service_role_order_items"
on public.order_items for all
to service_role
using      (true)
with check (true);

-- =====================================================
-- CART
-- =====================================================

drop policy if exists "cart_own"           on public.cart;
drop policy if exists "cart_admin"         on public.cart;
drop policy if exists "service_role_cart"  on public.cart;
-- legacy
drop policy if exists "users_read_own_cart"    on public.cart;
drop policy if exists "users_insert_own_cart"  on public.cart;
drop policy if exists "users_update_own_cart"  on public.cart;
drop policy if exists "users_delete_own_cart"  on public.cart;
drop policy if exists "admin_read_all_carts"   on public.cart;
drop policy if exists "service_role_cart_all"  on public.cart;
drop policy if exists "cart_user_full"         on public.cart;
drop policy if exists "cart_admin_access"      on public.cart;

create policy "cart_own"
on public.cart for all
to authenticated
using      (user_id = auth.uid())
with check (user_id = auth.uid());

create policy "cart_admin"
on public.cart for all
to authenticated
using      (private.is_admin_safe())
with check (private.is_admin_safe());

create policy "service_role_cart"
on public.cart for all
to service_role
using      (true)
with check (true);

-- =====================================================
-- WISHLIST
-- =====================================================

drop policy if exists "wishlist_own"           on public.wishlist;
drop policy if exists "wishlist_admin"         on public.wishlist;
drop policy if exists "service_role_wishlist"  on public.wishlist;
-- legacy
drop policy if exists "users_read_own_wishlist"    on public.wishlist;
drop policy if exists "users_insert_own_wishlist"  on public.wishlist;
drop policy if exists "users_delete_own_wishlist"  on public.wishlist;
drop policy if exists "service_role_wishlist_all"  on public.wishlist;
drop policy if exists "wishlist_user_full"         on public.wishlist;
drop policy if exists "wishlist_admin_access"      on public.wishlist;

create policy "wishlist_own"
on public.wishlist for all
to authenticated
using      (user_id = auth.uid())
with check (user_id = auth.uid());

create policy "wishlist_admin"
on public.wishlist for all
to authenticated
using      (private.is_admin_safe())
with check (private.is_admin_safe());

create policy "service_role_wishlist"
on public.wishlist for all
to service_role
using      (true)
with check (true);

-- =====================================================
-- REVIEWS
-- =====================================================

drop policy if exists "reviews_own"           on public.reviews;
drop policy if exists "reviews_public_read"   on public.reviews;
drop policy if exists "reviews_admin"         on public.reviews;
drop policy if exists "service_role_reviews"  on public.reviews;
-- legacy
drop policy if exists "users_read_own_reviews"    on public.reviews;
drop policy if exists "users_insert_own_reviews"  on public.reviews;
drop policy if exists "users_update_own_reviews"  on public.reviews;
drop policy if exists "users_delete_own_reviews"  on public.reviews;
drop policy if exists "admin_update_reviews"      on public.reviews;
drop policy if exists "admin_delete_reviews"      on public.reviews;
drop policy if exists "service_role_reviews_all"  on public.reviews;
drop policy if exists "reviews_user"              on public.reviews;

create policy "reviews_public_read"
on public.reviews for select
using (true);   -- anyone can read reviews

create policy "reviews_own"
on public.reviews for all
to authenticated
using      (user_id = auth.uid())
with check (user_id = auth.uid());

create policy "reviews_admin"
on public.reviews for all
to authenticated
using      (private.is_admin_safe())
with check (private.is_admin_safe());

create policy "service_role_reviews"
on public.reviews for all
to service_role
using      (true)
with check (true);

-- =====================================================
-- COUPONS
-- =====================================================

drop policy if exists "coupons_public_read"   on public.coupons;
drop policy if exists "admin_all_coupons"     on public.coupons;
drop policy if exists "service_role_coupons"  on public.coupons;
-- legacy
drop policy if exists "coupons_read_active"       on public.coupons;
drop policy if exists "admin_read_all_coupons"    on public.coupons;
drop policy if exists "admin_insert_coupons"      on public.coupons;
drop policy if exists "admin_update_coupons"      on public.coupons;
drop policy if exists "service_role_coupons_all"  on public.coupons;

create policy "coupons_public_read"
on public.coupons for select
using (status = 'active');

create policy "admin_all_coupons"
on public.coupons for all
to authenticated
using      (private.is_admin_safe())
with check (private.is_admin_safe());

create policy "service_role_coupons"
on public.coupons for all
to service_role
using      (true)
with check (true);

-- =====================================================
-- COUPON USAGE
-- =====================================================

drop policy if exists "coupon_usage_own"           on public.coupon_usage;
drop policy if exists "admin_all_coupon_usage"     on public.coupon_usage;
drop policy if exists "service_role_coupon_usage"  on public.coupon_usage;
-- legacy
drop policy if exists "users_read_own_coupon_usage"   on public.coupon_usage;
drop policy if exists "users_insert_coupon_usage"     on public.coupon_usage;
drop policy if exists "admin_read_all_coupon_usage"   on public.coupon_usage;
drop policy if exists "service_role_coupon_usage_all" on public.coupon_usage;

create policy "coupon_usage_own"
on public.coupon_usage for all
to authenticated
using      (user_id = auth.uid())
with check (user_id = auth.uid());

create policy "admin_all_coupon_usage"
on public.coupon_usage for all
to authenticated
using      (private.is_admin_safe())
with check (private.is_admin_safe());

create policy "service_role_coupon_usage"
on public.coupon_usage for all
to service_role
using      (true)
with check (true);

-- =====================================================
-- SHIPPING METHODS
-- =====================================================

drop policy if exists "shipping_public_read"   on public.shipping_methods;
drop policy if exists "admin_all_shipping"     on public.shipping_methods;
drop policy if exists "service_role_shipping"  on public.shipping_methods;
-- legacy
drop policy if exists "shipping_methods_read"            on public.shipping_methods;
drop policy if exists "admin_insert_shipping_methods"    on public.shipping_methods;
drop policy if exists "admin_update_shipping_methods"    on public.shipping_methods;
drop policy if exists "admin_delete_shipping_methods"    on public.shipping_methods;
drop policy if exists "service_role_shipping_methods_all" on public.shipping_methods;

create policy "shipping_public_read"
on public.shipping_methods for select
using (true);

create policy "admin_all_shipping"
on public.shipping_methods for all
to authenticated
using      (private.is_admin_safe())
with check (private.is_admin_safe());

create policy "service_role_shipping"
on public.shipping_methods for all
to service_role
using      (true)
with check (true);

-- =====================================================
-- NOTIFICATIONS
-- =====================================================

drop policy if exists "notifications_own"           on public.notifications;
drop policy if exists "admin_all_notifications"     on public.notifications;
drop policy if exists "service_role_notifications"  on public.notifications;
-- legacy
drop policy if exists "users_read_own_notifications"    on public.notifications;
drop policy if exists "users_update_own_notifications"  on public.notifications;
drop policy if exists "users_delete_own_notifications"  on public.notifications;
drop policy if exists "admin_read_all_notifications"    on public.notifications;
drop policy if exists "service_role_notifications_all"  on public.notifications;
drop policy if exists "notifications_user_access"       on public.notifications;
drop policy if exists "notifications_admin_access"      on public.notifications;

create policy "notifications_own"
on public.notifications for all
to authenticated
using      (user_id = auth.uid())
with check (user_id = auth.uid());

create policy "admin_all_notifications"
on public.notifications for all
to authenticated
using      (private.is_admin_safe())
with check (private.is_admin_safe());

create policy "service_role_notifications"
on public.notifications for all
to service_role
using      (true)
with check (true);

-- =====================================================
-- NOTIFICATION SETTINGS
-- =====================================================

drop policy if exists "notification_settings_own"           on public.notification_settings;
drop policy if exists "admin_all_notification_settings"     on public.notification_settings;
drop policy if exists "service_role_notification_settings"  on public.notification_settings;
-- legacy
drop policy if exists "users_read_own_notification_settings"   on public.notification_settings;
drop policy if exists "users_update_own_notification_settings" on public.notification_settings;
drop policy if exists "service_role_notification_settings_all" on public.notification_settings;
drop policy if exists "notification_settings_user_full"        on public.notification_settings;
drop policy if exists "notification_settings_admin_access"     on public.notification_settings;

create policy "notification_settings_own"
on public.notification_settings for all
to authenticated
using      (user_id = auth.uid())
with check (user_id = auth.uid());

create policy "admin_all_notification_settings"
on public.notification_settings for all
to authenticated
using      (private.is_admin_safe())
with check (private.is_admin_safe());

create policy "service_role_notification_settings"
on public.notification_settings for all
to service_role
using      (true)
with check (true);

-- =====================================================
-- AUTH LOGS
-- =====================================================

drop policy if exists "admin_read_auth_logs"    on public.auth_logs;
drop policy if exists "service_role_auth_logs"  on public.auth_logs;
-- legacy
drop policy if exists "auth_logs_admin_only"    on public.auth_logs;
drop policy if exists "service_role_auth_logs_all" on public.auth_logs;
drop policy if exists "admin_view_logs"         on public.auth_logs;

create policy "admin_read_auth_logs"
on public.auth_logs for select
to authenticated
using (private.is_admin_safe());

create policy "service_role_auth_logs"
on public.auth_logs for all
to service_role
using      (true)
with check (true);

-- =====================================================
-- USER SESSIONS
-- =====================================================

drop policy if exists "sessions_own"           on public.user_sessions;
drop policy if exists "admin_all_sessions"     on public.user_sessions;
drop policy if exists "service_role_sessions"  on public.user_sessions;
-- legacy
drop policy if exists "users_read_own_sessions"    on public.user_sessions;
drop policy if exists "users_delete_own_sessions"  on public.user_sessions;
drop policy if exists "service_role_user_sessions_all" on public.user_sessions;
drop policy if exists "sessions_user"              on public.user_sessions;
drop policy if exists "sessions_admin"             on public.user_sessions;

create policy "sessions_own"
on public.user_sessions for all
to authenticated
using      (user_id = auth.uid())
with check (user_id = auth.uid());

create policy "admin_all_sessions"
on public.user_sessions for all
to authenticated
using      (private.is_admin_safe())
with check (private.is_admin_safe());

create policy "service_role_sessions"
on public.user_sessions for all
to service_role
using      (true)
with check (true);

-- =====================================================
-- ADMIN AUDIT LOG
-- =====================================================

drop policy if exists "admin_read_audit_logs"     on public.admin_audit_log;
drop policy if exists "service_role_audit_log"    on public.admin_audit_log;
-- legacy
drop policy if exists "admin_audit_log_admin"          on public.admin_audit_log;
drop policy if exists "service_role_admin_audit_log_all" on public.admin_audit_log;

create policy "admin_read_audit_logs"
on public.admin_audit_log for select
to authenticated
using (private.is_admin_safe());

create policy "service_role_audit_log"
on public.admin_audit_log for all
to service_role
using      (true)
with check (true);

-- =====================================================
-- VERIFICATION LOGS
-- =====================================================

drop policy if exists "service_role_verification_logs" on public.verification_logs;
drop policy if exists "admin_read_verification_logs"   on public.verification_logs;
-- legacy
drop policy if exists "service_logs_only" on public.verification_logs;

create policy "admin_read_verification_logs"
on public.verification_logs for select
to authenticated
using (private.is_admin_safe());

create policy "service_role_verification_logs"
on public.verification_logs for all
to service_role
using      (true)
with check (true);

-- =====================================================
-- PAYMENT METHODS
-- =====================================================

drop policy if exists "payment_methods_own"           on public.payment_methods;
drop policy if exists "admin_read_payment_methods"    on public.payment_methods;
drop policy if exists "service_role_payment_methods"  on public.payment_methods;
-- legacy
drop policy if exists "users_read_own_payment_methods"    on public.payment_methods;
drop policy if exists "users_insert_own_payment_methods"  on public.payment_methods;
drop policy if exists "users_update_own_payment_methods"  on public.payment_methods;
drop policy if exists "users_delete_own_payment_methods"  on public.payment_methods;
drop policy if exists "admin_read_all_payment_methods"    on public.payment_methods;
drop policy if exists "service_role_payment_methods_all"  on public.payment_methods;

create policy "payment_methods_own"
on public.payment_methods for all
to authenticated
using      (user_id = auth.uid())
with check (user_id = auth.uid());

create policy "admin_read_payment_methods"
on public.payment_methods for select
to authenticated
using (private.is_admin_safe());

create policy "service_role_payment_methods"
on public.payment_methods for all
to service_role
using      (true)
with check (true);

-- =====================================================
-- LOGIN HISTORY
-- =====================================================

drop policy if exists "Users can view their own login history"   on public.login_history;
drop policy if exists "Users can insert their own login history" on public.login_history;
drop policy if exists "Service role can view login history"      on public.login_history;
drop policy if exists "Service role can insert login history"    on public.login_history;
drop policy if exists "Users can update login history"           on public.login_history;
drop policy if exists "Users can delete login history"           on public.login_history;

create policy "Users can view their own login history"
on public.login_history
for select
to authenticated
using (
  auth.uid() = user_id
);

create policy "Users can insert their own login history"
on public.login_history
for insert
to authenticated
with check (
  auth.uid() = user_id
);

create policy "Service role can view login history"
on public.login_history
for select
to service_role
using (true);

create policy "Service role can insert login history"
on public.login_history
for insert
to service_role
with check (true);

-- =====================================================
-- PASSWORD HISTORY
-- =====================================================

drop policy if exists "Users can view their own password history"   on public.password_history;
drop policy if exists "Users can insert their own password history" on public.password_history;
drop policy if exists "Service role can view password history"      on public.password_history;
drop policy if exists "Service role can insert password history"    on public.password_history;
drop policy if exists "Users can update password history"           on public.password_history;
drop policy if exists "Users can delete password history"           on public.password_history;

create policy "Users can view their own password history"
on public.password_history
for select
to authenticated
using (
  auth.uid() = user_id
);

create policy "Users can insert their own password history"
on public.password_history
for insert
to authenticated
with check (
  auth.uid() = user_id
);

create policy "Service role can view password history"
on public.password_history
for select
to service_role
using (true);

create policy "Service role can insert password history"
on public.password_history
for insert
to service_role
with check (true);