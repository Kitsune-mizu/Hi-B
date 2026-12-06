-- OPTIONAL: ENABLE UNVERIFIED USER CLEANUP CRON
-- DESTRUCTIVE: deletes unverified Auth users older than five minutes.
-- Run manually only after explicit security and retention approval.
DO $check$
BEGIN
  IF to_regprocedure('private.cleanup_expired_unverified_users()') IS NULL THEN
    RAISE EXCEPTION 'Run optional/cleanup_unverified_functions.sql first.';
  END IF;
END;
$check$;

CREATE EXTENSION IF NOT EXISTS pg_cron;

DO $schedule$
DECLARE
  v_job_id integer;
BEGIN
  IF to_regclass('cron.job') IS NULL THEN
    RAISE EXCEPTION 'pg_cron is unavailable.';
  END IF;
  FOR v_job_id IN SELECT jobid FROM cron.job WHERE jobname IN ('cleanup-unverified-users', 'hibi_cleanup_unverified_users') LOOP
    PERFORM cron.unschedule(v_job_id);
  END LOOP;
END;
$schedule$;

SELECT cron.schedule('cleanup-unverified-users', '*/5 * * * *', $cmd$ SELECT * FROM private.cleanup_expired_unverified_users(); $cmd$);
