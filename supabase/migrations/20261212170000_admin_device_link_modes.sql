-- Introduce explicit single-device and multi-device administrator modes.
-- This migration is intentionally newer than the already-applied
-- 20261212161000_enforce_admin_device_session_rls migration. Never edit that
-- historical migration. Existing accounts stay linked because the new column
-- defaults to true; false means full multi-device admin access, not a limited role.

begin;

alter table public.users
  add column if not exists device_link_required boolean not null default true;

comment on column public.users.device_link_required is
  'True requires a single bound admin browser/Auth session; false enables full multi-device admin access.';

create or replace function private.is_admin_safe()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, pg_temp
as $$
  select
    coalesce(auth.jwt() ->> 'role', '') = 'service_role'
    or exists (
      select 1
      from public.users as u
      where u.id = auth.uid()
        and u.role = 'admin'
        and (
          u.device_link_required is false
          or exists (
            select 1
            from public.admin_device_links as device_link
            where device_link.user_id = u.id
              and device_link.session_id::text = coalesce(auth.jwt() ->> 'session_id', '')
          )
        )
    );
$$;

revoke all on function private.is_admin_safe() from public, anon;
grant execute on function private.is_admin_safe() to authenticated, service_role;

commit;
