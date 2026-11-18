-- =====================================================
-- 06_CRON_AUTOMATION.SQL
-- Hikaru Bouken – E-Commerce System
-- =====================================================
-- Purpose : Scheduled cleanup of unverified auth users
-- Run order: 6th – after 05_rls_policies.sql
-- Idempotent: YES (uses CREATE OR REPLACE, drops old schedules)
-- =====================================================
-- Logic:
--   Every minute pg_cron calls cleanup_expired_unverified_users()
--   • Users unverified for 4–5 min → warning logged
--   • Users unverified for > 5 min → deleted (admin role excluded)
-- =====================================================

-- Ensure pg_cron extension exists and is configured
create extension if not exists pg_cron;

-- Configure pg_cron to run in the background (if not already configured)
-- This ensures the cron scheduler is active
do $$
begin
  -- Check if cron extension is properly loaded
  if not exists (select 1 from pg_extension where extname = 'pg_cron') then
    -- In hosted Supabase environments pg_cron may not be enabled by default.
    -- If cron is unavailable, consider enabling it via your DB settings
    -- or run this cleanup as a scheduled Edge Function instead.
    raise notice 'pg_cron extension not found, please enable it in Supabase';
  end if;
end $$;

-- =====================================================
-- CLEANUP FUNCTION
-- =====================================================

create or replace function private.cleanup_expired_unverified_users()
returns table (
  users_warned  bigint,
  users_deleted bigint,
  execution_time text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_start        timestamp := now();
  v_warned_count bigint    := 0;
  v_deleted_count bigint   := 0;
  v_deleted_public bigint  := 0;
  v_deleted_auth   bigint  := 0;
begin
  -- ── 1. Warn users who have been unverified for 4–5 minutes ──────────────
  insert into public.verification_logs (user_id, email, status, created_at)
  select
    au.id,
    au.email,
    'warning_unverified',
    now()
  from auth.users au
  where au.email_confirmed_at is null
    and au.created_at < now() - interval '4 minutes'
    and au.created_at >= now() - interval '5 minutes'
    -- only warn once
    and not exists (
      select 1 from public.verification_logs vl
      where vl.user_id = au.id
        and vl.status = 'warning_unverified'
    )
    -- never touch admin accounts
    and not exists (
      select 1 from public.users pu
      where pu.id = au.id
        and pu.role = 'admin'
    );

  get diagnostics v_warned_count = row_count;

  -- ── 2. Log before deletion ───────────────────────────────────────────────
  insert into public.verification_logs (user_id, email, status, created_at)
  select
    au.id,
    au.email,
    'deleted_unverified',
    now()
  from auth.users au
  where au.email_confirmed_at is null
    and au.created_at < now() - interval '5 minutes'
    and not exists (
      select 1
      from public.users pu
      where pu.id = au.id
        and pu.role = 'admin'
    )
    and not exists (
      select 1
      from public.verification_logs vl
      where vl.user_id = au.id
        and vl.status = 'deleted_unverified'
    );

  -- ── 3. Delete from public.users first (if exists) ───────────────────────
  delete from public.users u
  where u.id in (
    select au.id
    from auth.users au
    where au.email_confirmed_at is null
      and au.created_at < now() - interval '5 minutes'
      and not exists (
        select 1 from public.users pu
        where pu.id = au.id
          and pu.role = 'admin'
      )
  );

  get diagnostics v_deleted_public = row_count;

  -- ── 4. Delete from auth.users ───────────────────────────────────────────
  delete from auth.users au
  where au.email_confirmed_at is null
    and au.created_at < now() - interval '5 minutes'
    and not exists (
      select 1 from public.users pu
      where pu.id = au.id
        and pu.role = 'admin'
    );

  get diagnostics v_deleted_auth = row_count;

  v_deleted_count := greatest(
    coalesce(v_deleted_public, 0),
    coalesce(v_deleted_auth, 0)
  );

  return query
  select
    v_warned_count,
    v_deleted_count,
    format('Execution time: %s', now() - v_start);
end;
$$;

-- ── Permissions ───────────────────────────────────────────────────────────────
revoke execute on function private.cleanup_expired_unverified_users()
  from anon, authenticated;

grant execute on function private.cleanup_expired_unverified_users()
  to service_role;

-- =====================================================
-- DUPLICATE-SCHEDULE CLEANUP HELPER
-- =====================================================

create or replace function private.cleanup_duplicate_schedules()
returns table (
  jobs_removed bigint,
  job_names    text[]
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rec          record;
  v_removed      bigint  := 0;
  v_removed_names text[] := '{}';
begin
  -- Keep only the lowest jobid per name; unschedule all others
  for v_rec in
    select jobid, jobname
    from cron.job
    where jobname in (
      select jobname from cron.job
      group by jobname having count(*) > 1
    )
    order by jobname, jobid desc   -- newest first → these are the duplicates
  loop
    -- Skip if this is the oldest (surviving) entry for this name
    continue when not exists (
      select 1 from cron.job j2
      where j2.jobname = v_rec.jobname
        and j2.jobid   > v_rec.jobid
    );

    perform cron.unschedule(v_rec.jobid);
    v_removed       := v_removed + 1;
    v_removed_names := v_removed_names || v_rec.jobname;
  end loop;

  return query select v_removed, v_removed_names;
end;
$$;

revoke execute on function private.cleanup_duplicate_schedules()
  from anon, authenticated;

grant execute on function private.cleanup_duplicate_schedules()
  to service_role;

-- =====================================================
-- SCHEDULE CRON JOB
-- Removes any existing schedules with the same name first
-- to stay idempotent across repeated runs.
-- =====================================================

do $$
declare
  v_job_id integer;
begin
  for v_job_id in
    select jobid from cron.job
    where jobname = 'cleanup-unverified-users'
  loop
    perform cron.unschedule(v_job_id);
    raise notice 'Removed existing cron job id: %', v_job_id;
  end loop;
end $$;

select cron.schedule(
  'cleanup-unverified-users',
  '* * * * *',      -- every minute
  $cmd$
    select * from private.cleanup_expired_unverified_users();
  $cmd$
);

-- ── Verification ──────────────────────────────────────────────────────────────
select jobid, jobname, schedule, active
from cron.job
where jobname = 'cleanup-unverified-users';