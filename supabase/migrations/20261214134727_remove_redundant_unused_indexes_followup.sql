begin;

-- Remove unused indexes whose access paths are already covered or are not
-- used by the current application query patterns. Keep foreign-key indexes,
-- search indexes, and workload-specific composite indexes.

drop index if exists public.idx_users_country;
drop index if exists public.idx_users_city;
drop index if exists public.idx_users_province;

-- The catalog RPC filters by effective/discounted price, not raw price.
-- Brand and stock composite indexes remain available for the supported filters.
drop index if exists public.idx_products_brand;
drop index if exists public.idx_products_price;
drop index if exists public.idx_products_stock;

-- The status/created composite index covers pending-order lookups.
drop index if exists public.idx_orders_pending;

-- Cart reads are scoped by user_id; no current query sorts by updated_at.
drop index if exists public.idx_cart_updated;

-- Product-scoped review reads use the product_id + created_at index;
-- product_id + rating also covers the product_id prefix.
drop index if exists public.idx_reviews_product_id;
drop index if exists public.idx_reviews_rating;
drop index if exists public.idx_reviews_created_rating;

-- Current notification reads use user_id/created_at and the partial unread index.
drop index if exists public.idx_notifications_read_status;
drop index if exists public.idx_notifications_read_created;

-- Auth-log queries use user_id and (activity_type, created_at), not email.
drop index if exists public.idx_auth_logs_activity_type;
drop index if exists public.idx_auth_logs_email;
drop index if exists public.idx_auth_logs_email_created;

-- The application queries each history by user_id and created_at together.
drop index if exists public.idx_login_history_created_at;
drop index if exists public.idx_password_history_created_at;

commit;
