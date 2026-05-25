-- =====================================================
-- 12_ADD_STRUCTURED_ADDRESS_FIELDS.SQL
-- Hikaru Bouken – E-Commerce System
-- =====================================================
-- Purpose : Add structured address fields to users table
-- Run order: 12th – after 11_add_product_images_array.sql
-- Idempotent: YES (uses ALTER TABLE IF NOT EXISTS)
-- =====================================================

-- Add structured address fields to users table
ALTER TABLE public.users 
ADD COLUMN IF NOT EXISTS country TEXT,
ADD COLUMN IF NOT EXISTS province TEXT,
ADD COLUMN IF NOT EXISTS city TEXT,
ADD COLUMN IF NOT EXISTS district TEXT,
ADD COLUMN IF NOT EXISTS subdistrict TEXT,
ADD COLUMN IF NOT EXISTS postal_code TEXT,
ADD COLUMN IF NOT EXISTS street TEXT;

-- Note: We keep the existing 'address' column for backward compatibility
-- The 'address' column will continue to store the formatted multi-line address
-- New structured fields provide granular address data for better logistics

-- Add comments to document the new fields
COMMENT ON COLUMN public.users.country IS 'Country name (e.g., Indonesia, Japan, United States)';
COMMENT ON COLUMN public.users.province IS 'Province, state, or prefecture name';
COMMENT ON COLUMN public.users.city IS 'City or municipality name';
COMMENT ON COLUMN public.users.district IS 'District, ward, or county name';
COMMENT ON COLUMN public.users.subdistrict IS 'Subdistrict, block, or village name';
COMMENT ON COLUMN public.users.postal_code IS 'Postal or ZIP code (5 digits for Indonesia)';
COMMENT ON COLUMN public.users.street IS 'Street address including building number, apartment, etc.';

-- Create index on country for faster filtering by region
CREATE INDEX IF NOT EXISTS idx_users_country ON public.users(country);

-- Create index on city for faster filtering by city
CREATE INDEX IF NOT EXISTS idx_users_city ON public.users(city);

-- Create index on province for faster filtering by province
CREATE INDEX IF NOT EXISTS idx_users_province ON public.users(province);
