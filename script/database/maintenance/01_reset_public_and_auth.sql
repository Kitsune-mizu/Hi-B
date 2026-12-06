-- =====================================================
-- MANUAL MAINTENANCE: RESET PUBLIC SCHEMA + AUTH USERS
-- =====================================================
-- WARNING: MANUAL DESTRUCTIVE SCRIPT. DO NOT RUN IN PRODUCTION.
-- NEVER RUN AS PART OF THE NORMAL BASELINE SETUP SEQUENCE.
--
-- Scope and boundaries:
--   • Removes every object in schema public (tables, views, functions,
--     policies, sequences, etc.) and all Auth users with their FK-dependent rows.
--   • Does NOT reset Supabase Storage buckets or files.
--   • Does NOT reset Edge Functions or project environment secrets.
--   • Does NOT reset Supabase Auth configuration (SMTP, providers, templates).
--   • Does NOT reset database extensions or schemas other than public.
--
-- Run only when a complete application-data reset and deletion of all
-- Auth users are intentionally requested in a local/disposable environment.
-- =====================================================

BEGIN;

-- DROP SCHEMA ... CASCADE replaces the redundant loop that individually
-- dropped every public table first.
DROP SCHEMA IF EXISTS public CASCADE;
CREATE SCHEMA public AUTHORIZATION postgres;

-- Keep the standard Supabase access model: public roles get USAGE only,
-- not CREATE on the exposed schema.
GRANT ALL ON SCHEMA public TO postgres;
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- TRUNCATE ... CASCADE removes all Auth users and FK-dependent Auth records.
-- Do not run DELETE and TRUNCATE together; that would be redundant.
TRUNCATE TABLE auth.users CASCADE;

COMMIT;
