-- Hikaru Bouken database rebuild (draft)
-- Purpose: establish Supabase-specific private schema and fail-fast prerequisites.
-- Depends on: a fresh Supabase project with auth schema and standard API roles.
-- No extension is needed: gen_random_uuid() is built into supported PostgreSQL.
-- No Storage or cron objects are created; current source does not require Storage
-- and unverified-account cleanup is intentionally disabled.

do $$
begin
  if current_setting('server_version_num')::integer < 150000 then
    raise exception 'Hikaru Bouken draft requires PostgreSQL 15 or newer';
  end if;

  if not exists (
    select 1
    from pg_catalog.pg_roles
    where rolname = current_user
      and (rolsuper or rolbypassrls)
  ) then
    raise exception
      'Migrations must run as a trusted Supabase database owner with BYPASSRLS';
  end if;

  if to_regrole('anon') is null
     or to_regrole('authenticated') is null
     or to_regrole('service_role') is null
     or to_regprocedure('auth.uid()') is null
     or to_regprocedure('auth.role()') is null then
    raise exception
      'This migration requires a Supabase database with anon/authenticated/service_role and auth.uid()/auth.role()';
  end if;
end;
$$;

create schema if not exists private;

revoke all on schema private from public, anon, authenticated, service_role;
grant usage on schema private to authenticated, service_role;

revoke create on schema public from public, anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;
