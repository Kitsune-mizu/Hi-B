-- =====================================================
-- 04_REALTIME_PUBLICATION.SQL
-- Hikaru Bouken – Supabase / PostgreSQL
-- =====================================================
-- Purpose: Ensure the expected tables are members of supabase_realtime.
-- Only tables actively subscribed to by the client (orders, notifications)
-- are published. This minimizes WAL replication overhead.
-- Safe to re-run: creates the publication only when absent and adds only
-- missing tables. NEVER drops/recreates the Supabase-managed publication.
-- Run after 01_schema_indexes.sql.
-- =====================================================

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_publication
    WHERE pubname = 'supabase_realtime'
  ) THEN
    EXECUTE 'CREATE PUBLICATION supabase_realtime';
  END IF;
END;
$$;

DO $$
DECLARE
  v_table text;
BEGIN
  FOREACH v_table IN ARRAY ARRAY[
    'orders',
    'notifications'
  ] LOOP
    IF to_regclass(format('%I.%I', 'public', v_table)) IS NOT NULL
       AND NOT EXISTS (
         SELECT 1
         FROM pg_catalog.pg_publication_tables
         WHERE pubname = 'supabase_realtime'
           AND schemaname = 'public'
           AND tablename = v_table
       ) THEN
      EXECUTE format(
        'ALTER PUBLICATION supabase_realtime ADD TABLE %I.%I',
        'public', v_table
      );
    END IF;
  END LOOP;
END;
$$;
