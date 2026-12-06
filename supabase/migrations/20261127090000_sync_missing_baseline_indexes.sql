-- Restore baseline indexes missing from the migration chain.
-- IF NOT EXISTS keeps this migration safe when indexes already exist.

begin;

create index if not exists idx_users_email    on public.users(email);

create index if not exists idx_users_role     on public.users(role);

create index if not exists idx_users_created  on public.users(created_at);

create index if not exists idx_users_admins   on public.users(id) where role = 'admin';

create index if not exists idx_users_country  on public.users(country);

create index if not exists idx_users_city     on public.users(city);

create index if not exists idx_users_province on public.users(province);

create index if not exists idx_products_slug            on public.products(slug);

create index if not exists idx_products_category        on public.products(category);

create index if not exists idx_products_brand           on public.products(brand);

create index if not exists idx_products_price           on public.products(price);

create index if not exists idx_products_stock           on public.products(stock);

create index if not exists idx_products_active          on public.products(stock) where stock > 0;

create index if not exists idx_products_category_price  on public.products(category, price);

create index if not exists idx_products_brand_category  on public.products(brand, category);

create index if not exists idx_products_stock_created   on public.products(stock, created_at desc);

create index if not exists idx_orders_user_id      on public.orders(user_id);

create index if not exists idx_orders_status       on public.orders(status);

create index if not exists idx_orders_created      on public.orders(created_at);

create index if not exists idx_orders_user_status  on public.orders(user_id, status);

create index if not exists idx_orders_pending      on public.orders(created_at) where status = 'pending';

create index if not exists idx_order_items_order_product on public.order_items(order_id, product_id);

create index if not exists idx_cart_user_id      on public.cart(user_id);

create index if not exists idx_cart_user_product on public.cart(user_id, product_id);

create index if not exists idx_cart_updated      on public.cart(updated_at desc);

create index if not exists idx_wishlist_user_id      on public.wishlist(user_id);

create index if not exists idx_wishlist_user_product on public.wishlist(user_id, product_id);

create index if not exists idx_user_profile_entries_user_id               on public.user_profile_entries(user_id);

create index if not exists idx_reviews_product_id     on public.reviews(product_id);

create index if not exists idx_reviews_user_id        on public.reviews(user_id);

create index if not exists idx_reviews_rating         on public.reviews(rating);

create index if not exists idx_reviews_product_rating on public.reviews(product_id, rating);

create index if not exists idx_reviews_created_rating on public.reviews(created_at desc, rating);

create index if not exists idx_payment_methods_user_id         on public.payment_methods(user_id);

create index if not exists idx_notifications_user_id           on public.notifications(user_id);

create index if not exists idx_notifications_read_status       on public.notifications(read_status);

create index if not exists idx_notifications_user_read_created on public.notifications(user_id, read_status, created_at desc);

create index if not exists idx_notifications_user_type_created on public.notifications(user_id, type, created_at desc);

create index if not exists idx_notifications_read_created      on public.notifications(read_status, created_at desc);

create index if not exists idx_notifications_unread            on public.notifications(user_id, created_at) where read_status = false;

create index if not exists idx_auth_logs_email            on public.auth_logs(email);

create index if not exists idx_auth_logs_activity_type    on public.auth_logs(activity_type);

create index if not exists idx_auth_logs_created          on public.auth_logs(created_at);

create index if not exists idx_auth_logs_email_created    on public.auth_logs(email, created_at desc);

create index if not exists idx_auth_logs_activity_created on public.auth_logs(activity_type, created_at desc);

create index if not exists idx_verification_logs_user_id    on public.verification_logs(user_id);

create index if not exists idx_verification_logs_status     on public.verification_logs(status);

create index if not exists idx_verification_logs_created_at on public.verification_logs(created_at);

create index if not exists idx_admin_audit_admin_id  on public.admin_audit_log(admin_id);

create index if not exists idx_admin_audit_action    on public.admin_audit_log(action);

create index if not exists idx_admin_audit_created   on public.admin_audit_log(created_at);

create index if not exists idx_login_history_user_id    on public.login_history(user_id);

create index if not exists idx_login_history_created_at on public.login_history(created_at desc);

create index if not exists idx_password_history_user_id    on public.password_history(user_id);

create index if not exists idx_password_history_created_at on public.password_history(created_at desc);

commit;
