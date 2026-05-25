-- =====================================================
-- UPDATE SHIPPING STRUCTURE
-- =====================================================

-- DROP OLD SHIPPING METHOD CONSTRAINT

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'orders_shipping_method_check'
  ) THEN
    ALTER TABLE public.orders
    DROP CONSTRAINT orders_shipping_method_check;
  END IF;
END $$;

-- CREATE NEW SHIPPING METHOD CONSTRAINT

ALTER TABLE public.orders
ADD CONSTRAINT orders_shipping_method_check
CHECK (
  shipping_method IN (
    'standard',
    'express'
  )
);

-- =====================================================
-- ADD CARRIER COLUMN
-- =====================================================

ALTER TABLE public.orders
ADD COLUMN IF NOT EXISTS carrier text;

-- =====================================================
-- DROP OLD CARRIER CONSTRAINT
-- =====================================================

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'orders_carrier_check'
  ) THEN
    ALTER TABLE public.orders
    DROP CONSTRAINT orders_carrier_check;
  END IF;
END $$;

-- =====================================================
-- CREATE NEW CARRIER CONSTRAINT
-- =====================================================

ALTER TABLE public.orders
ADD CONSTRAINT orders_carrier_check
CHECK (
  carrier IN (
    'dhl',
    'jne',
    'jnt',
    'fedex'
  )
);

-- =====================================================
-- MIGRATE OLD DATA
-- =====================================================

UPDATE public.orders
SET
  carrier = CASE
    WHEN shipping_method = 'express'
      THEN 'dhl'
    ELSE 'jne'
  END
WHERE carrier IS NULL;

-- FIX INVALID SHIPPING METHODS

UPDATE public.orders
SET shipping_method = 'standard'
WHERE shipping_method NOT IN (
  'standard',
  'express'
);

-- =====================================================
-- SET NOT NULL
-- =====================================================

ALTER TABLE public.orders
ALTER COLUMN carrier
SET NOT NULL;