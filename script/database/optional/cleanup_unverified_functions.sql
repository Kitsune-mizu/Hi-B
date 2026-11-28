-- =====================================================
-- OPTIONAL/CLEANUP_UNVERIFIED_FUNCTIONS.SQL
-- Hibi cleanup function definitions (scheduler disabled).
-- =====================================================
-- Defines cleanup helpers only. No automatic schedule is installed.
-- This optional helper is required only before optional/enable_unverified_cleanup_cron.sql.
-- WARNING: Cleanup deletes unverified Auth accounts older than five minutes,
-- except accounts whose public profile role is admin.
-- Review and approve the retention policy before enabling it.
-- =====================================================

-- SECTION 1 - CLEANUP FUNCTION
-- =====================================================

create or replace function private.cleanup_expired_unverified_users()
returns table (
  users_deleted bigint,
  execution_time text
)
language plpgsql
security definer
set search_path = pg_catalog, pg_temp
as $$
declare
  v_start         timestamp := clock_timestamp();
  v_deleted_count bigint    := 0;
begin
  -- Delete unverified non-admin users older than 5 minutes
  -- Deleting from auth.users cascades to public.users and dependent tables.
  delete from auth.users as au
  where au.email_confirmed_at is null
    and au.created_at < now() - interval '5 minutes'
    and not exists (
      select 1
      from public.users as pu
      where pu.id = au.id
        and pu.role = 'admin'
    );

  get diagnostics v_deleted_count = row_count;

  return query
  select
    v_deleted_count,
    format('Execution time: %s', clock_timestamp() - v_start);
exception when others then
  raise warning 'cleanup_expired_unverified_users error: %', sqlerrm;
  return query select 0::bigint, format('Error: %s', sqlerrm);
end;
$$;

-- Permissions: service_role and internal cron only; no public execution
revoke all on function private.cleanup_expired_unverified_users()
  from public, anon, authenticated;

grant execute on function private.cleanup_expired_unverified_users()
  to service_role;

-- =====================================================
-- SECTION 2 - SCHEDULE DEDUPLICATION HELPER
-- =====================================================

create or replace function private.cleanup_duplicate_schedules()
returns table (
  jobs_removed bigint,
  job_names    text[]
)
language plpgsql
security definer
set search_path = pg_catalog, pg_temp
as $$
declare
  v_rec           record;
  v_removed       bigint  := 0;
  v_removed_names text[]  := '{}';
begin
  for v_rec in
    select jobid, jobname
    from cron.job
    where jobname in (
      select jobname from cron.job
      group by jobname having count(*) > 1
    )
    order by jobname, jobid desc
  loop
    continue when not exists (
      select 1 from cron.job as j2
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

revoke all on function private.cleanup_duplicate_schedules()
  from public, anon, authenticated;

grant execute on function private.cleanup_duplicate_schedules()
  to service_role;

-- =====================================================
