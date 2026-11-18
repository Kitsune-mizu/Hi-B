-- Add image_urls array field and discount_price to products table
ALTER TABLE public.products 
ADD COLUMN IF NOT EXISTS image_urls text[],
ADD COLUMN IF NOT EXISTS discount_price numeric;

-- Migrate existing single image_url to image_urls array
UPDATE public.products 
SET image_urls = ARRAY[image_url] 
WHERE image_url IS NOT NULL 
AND (image_urls IS NULL OR array_length(image_urls, 1) IS NULL);