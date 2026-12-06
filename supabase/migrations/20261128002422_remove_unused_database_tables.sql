-- =========================================================
-- REMOVE UNUSED DATABASE TABLES
-- =========================================================

-- Remove coupon module; coupon_usage references coupons.
DROP TABLE IF EXISTS public.coupon_usage;
DROP TABLE IF EXISTS public.coupons;

-- Categories are derived from products.category and app constants.
DROP TABLE IF EXISTS public.categories;

-- Shipping options are maintained in application constants.
DROP TABLE IF EXISTS public.shipping_methods;

-- Authentication sessions are managed by Supabase Auth.
DROP TABLE IF EXISTS public.user_sessions;

-- Remove unused verification logger before removing its table.
DROP FUNCTION IF EXISTS
    private.log_verification_activity(uuid, text, text, text, text);

DROP TABLE IF EXISTS public.verification_logs;
DROP TABLE IF EXISTS public.audit_logs;

-- Refresh PostgREST schema cache.
NOTIFY pgrst, 'reload schema';