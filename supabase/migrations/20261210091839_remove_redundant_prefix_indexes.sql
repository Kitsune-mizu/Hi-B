-- Remove redundant single-column indexes covered by retained composite indexes.
-- Composite indexes keep the same leading columns and remain available.
-- No table data or constraints are modified.

DROP INDEX IF EXISTS public.idx_orders_user_id;
DROP INDEX IF EXISTS public.idx_notifications_user_id;
DROP INDEX IF EXISTS public.order_items_order_id_idx;
DROP INDEX IF EXISTS public.idx_password_history_user_id;
DROP INDEX IF EXISTS public.idx_products_category;
