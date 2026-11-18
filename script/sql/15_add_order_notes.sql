-- =====================================================
-- 15_ADD_ORDER_NOTES.SQL
-- Hikaru Bouken – E-Commerce System
-- =====================================================
-- Purpose : Add notes field to orders table for customer notes
-- Run order: 15th – after 14_update_password_history.sql
-- Idempotent: YES (uses ALTER TABLE IF NOT EXISTS equivalent)
-- =====================================================

-- Add notes column to orders table
ALTER TABLE public.orders 
ADD COLUMN IF NOT EXISTS notes text;

-- Add comment to the column
COMMENT ON COLUMN public.orders.notes IS 'Customer notes or special instructions for the order';
