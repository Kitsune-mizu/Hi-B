-- =====================================================
-- MANUAL MAINTENANCE: RESET HIBI PG_CRON JOBS
-- =====================================================
-- WARNING: MANUAL DESTRUCTIVE SCRIPT. DO NOT RUN IN PRODUCTION WITHOUT APPROVAL.
-- NEVER RUN AS PART OF THE NORMAL BASELINE SETUP SEQUENCE.
--
-- Scope and safety guarantees:
--   • Only unschedules HIBI-SPECIFIC cron jobs ('cleanup-unverified-users', 'hibi_cleanup_unverified_users').
--   • Does NOT unschedule jobs belonging to other applications or Supabase system tasks.
--   • Does NOT drop the managed pg_cron extension.
--   • Cleans up the private.cleanup_expired_unverified_users() function.
-- =====================================================

DO $$
DECLARE
  r record;
BEGIN
  IF to_regclass('cron.job') IS NOT NULL THEN
    FOR r IN (
      SELECT jobid, jobname
      FROM cron.job
      WHERE jobname IN ('cleanup-unverified-users', 'hibi_cleanup_unverified_users')
    ) LOOP
      PERFORM cron.unschedule(r.jobid);
      RAISE NOTICE 'Unscheduled Hibi cron job: % (ID: %)', r.jobname, r.jobid;
    END LOOP;
  END IF;
END
$$;

-- Drop the cleanup function in schema private (and legacy public if present)
DROP FUNCTION IF EXISTS private.cleanup_expired_unverified_users();
DROP FUNCTION IF EXISTS public.cleanup_expired_unverified_users();
DROP FUNCTION IF EXISTS private.cleanup_duplicate_schedules();
