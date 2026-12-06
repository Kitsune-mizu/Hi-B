-- Align updated_at trigger names with the canonical SQL baseline.
begin;

drop trigger if exists users_set_updated_at on public.users;
drop trigger if exists trg_users_updated_at on public.users;
create trigger trg_users_updated_at
before update on public.users
for each row execute function private.set_updated_at();

drop trigger if exists products_set_updated_at on public.products;
drop trigger if exists trg_products_updated_at on public.products;
create trigger trg_products_updated_at
before update on public.products
for each row execute function private.set_updated_at();

drop trigger if exists cart_set_updated_at on public.cart;
drop trigger if exists trg_cart_updated_at on public.cart;
create trigger trg_cart_updated_at
before update on public.cart
for each row execute function private.set_updated_at();

drop trigger if exists orders_set_updated_at on public.orders;
drop trigger if exists trg_orders_updated_at on public.orders;
create trigger trg_orders_updated_at
before update on public.orders
for each row execute function private.set_updated_at();

drop trigger if exists user_profile_entries_set_updated_at on public.user_profile_entries;
drop trigger if exists trg_user_profile_entries_updated_at on public.user_profile_entries;
create trigger trg_user_profile_entries_updated_at
before update on public.user_profile_entries
for each row execute function private.set_updated_at();

drop trigger if exists reviews_set_updated_at on public.reviews;
drop trigger if exists trg_reviews_updated_at on public.reviews;
create trigger trg_reviews_updated_at
before update on public.reviews
for each row execute function private.set_updated_at();

drop trigger if exists payment_methods_set_updated_at on public.payment_methods;
drop trigger if exists trg_payment_methods_updated_at on public.payment_methods;
create trigger trg_payment_methods_updated_at
before update on public.payment_methods
for each row execute function private.set_updated_at();

drop trigger if exists notification_settings_set_updated_at on public.notification_settings;
drop trigger if exists trg_notification_settings_updated_at on public.notification_settings;
create trigger trg_notification_settings_updated_at
before update on public.notification_settings
for each row execute function private.set_updated_at();

commit;
