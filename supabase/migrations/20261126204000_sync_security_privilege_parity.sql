-- Synchronize security privileges and service-role RLS policy parity.
-- Aligns the migration state with script/database/01_schema_indexes.sql
-- and script/database/03_rls_grants.sql.

begin;

-- Required by authenticated RLS policies that call private.is_admin_safe().
revoke all on schema private
from public, anon, authenticated, service_role;

grant usage on schema private
to authenticated, service_role;

-- The view must not be accessible to anonymous users.
-- Authenticated users and trusted server-side service_role retain DML access.
revoke all on table public.saved_payment_methods
from public, anon, authenticated, service_role;

grant select, insert, update, delete
on table public.saved_payment_methods
to authenticated, service_role;


-- Restore explicit service_role RLS policies from the canonical baseline.
-- service_role currently has BYPASSRLS; these policies preserve explicit
-- access definitions and parity with the baseline.

drop policy if exists "service_role_users" on public.users;
create policy "service_role_users" on public.users
for all to service_role using (true) with check (true);

drop policy if exists "service_role_products" on public.products;
create policy "service_role_products" on public.products
for all to service_role using (true) with check (true);

drop policy if exists "service_role_cart" on public.cart;
create policy "service_role_cart" on public.cart
for all to service_role using (true) with check (true);

drop policy if exists "service_role_wishlist" on public.wishlist;
create policy "service_role_wishlist" on public.wishlist
for all to service_role using (true) with check (true);

drop policy if exists "service_role_user_profile_entries" on public.user_profile_entries;
create policy "service_role_user_profile_entries" on public.user_profile_entries
for all to service_role using (true) with check (true);

drop policy if exists "service_role_orders" on public.orders;
create policy "service_role_orders" on public.orders
for all to service_role using (true) with check (true);

drop policy if exists "service_role_order_items" on public.order_items;
create policy "service_role_order_items" on public.order_items
for all to service_role using (true) with check (true);

drop policy if exists "service_role_reviews" on public.reviews;
create policy "service_role_reviews" on public.reviews
for all to service_role using (true) with check (true);

drop policy if exists "service_role_payment_methods" on public.payment_methods;
create policy "service_role_payment_methods" on public.payment_methods
for all to service_role using (true) with check (true);

drop policy if exists "service_role_notifications" on public.notifications;
create policy "service_role_notifications" on public.notifications
for all to service_role using (true) with check (true);

drop policy if exists "service_role_notification_settings" on public.notification_settings;
create policy "service_role_notification_settings" on public.notification_settings
for all to service_role using (true) with check (true);

drop policy if exists "service_role_login_history" on public.login_history;
create policy "service_role_login_history" on public.login_history
for all to service_role using (true) with check (true);

drop policy if exists "service_role_password_history" on public.password_history;
create policy "service_role_password_history" on public.password_history
for all to service_role using (true) with check (true);

drop policy if exists "service_role_auth_logs" on public.auth_logs;
create policy "service_role_auth_logs" on public.auth_logs
for all to service_role using (true) with check (true);

drop policy if exists "service_role_verification_logs" on public.verification_logs;
create policy "service_role_verification_logs" on public.verification_logs
for all to service_role using (true) with check (true);

drop policy if exists "service_role_admin_audit_log" on public.admin_audit_log;
create policy "service_role_admin_audit_log" on public.admin_audit_log
for all to service_role using (true) with check (true);

drop policy if exists "service_role_audit_logs" on public.audit_logs;
create policy "service_role_audit_logs" on public.audit_logs
for all to service_role using (true) with check (true);
notify pgrst, 'reload schema';

commit;
