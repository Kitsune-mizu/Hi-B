-- =====================================================
-- 11_ADD_PRODUCT_IMAGES_ARRAY.SQL
-- Hikaru Bouken – E-Commerce System
-- =====================================================
-- Purpose : Add image_urls array field to products table
-- Run order: 11th – after 10_update.sql
-- Idempotent: YES (uses ALTER TABLE IF NOT EXISTS)
-- =====================================================

-- Add image_urls array field to products table
ALTER TABLE public.products 
ADD COLUMN IF NOT EXISTS image_urls text[];

-- Migrate existing single image_url to image_urls array
UPDATE public.products 
SET image_urls = ARRAY[image_url] 
WHERE image_url IS NOT NULL 
AND (image_urls IS NULL OR array_length(image_urls, 1) IS NULL);

-- Note: We keep image_url for backward compatibility
-- New code should use image_urls array

ALTER TABLE products
ADD COLUMN IF NOT EXISTS discount_price numeric;