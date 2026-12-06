-- Remove standalone indexes duplicated by existing UNIQUE constraints.
-- Keep the unique constraint indexes intact.

DROP INDEX IF EXISTS public.idx_cart_user_product;
DROP INDEX IF EXISTS public.idx_categories_slug;
DROP INDEX IF EXISTS public.idx_coupons_code;
DROP INDEX IF EXISTS public.idx_products_slug;
DROP INDEX IF EXISTS public.idx_user_sessions_token;
DROP INDEX IF EXISTS public.idx_users_email;
DROP INDEX IF EXISTS public.idx_wishlist_user_product;