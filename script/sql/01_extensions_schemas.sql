-- =====================================================
-- 01_EXTENSIONS_SCHEMAS.SQL
-- Hikaru Bouken – E-Commerce System
-- =====================================================
-- Purpose : Enable required extensions and create schemas
-- Run order: 1st – must run before all other scripts
-- Idempotent: YES (safe to run multiple times)
-- =====================================================

-- =====================================================
-- EXTENSIONS
-- =====================================================

create extension if not exists "uuid-ossp";   -- UUID generation
create extension if not exists "pgcrypto";    -- Password hashing, gen_random_bytes
create extension if not exists "pg_cron";     -- Scheduled jobs

-- =====================================================
-- SCHEMAS
-- =====================================================

-- private  : Internal helper functions (not exposed via PostgREST)
-- private_admin : Reserved for future privileged admin-only functions
create schema if not exists private;
create schema if not exists private_admin;

-- Revoke public access to private schemas
revoke all on schema private       from public, anon, authenticated;
revoke all on schema private_admin from public, anon, authenticated;

-- Allow service_role to use private schemas
grant usage on schema private       to service_role;
grant usage on schema private_admin to service_role;
