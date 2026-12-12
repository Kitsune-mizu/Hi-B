-- Enforce the one-device / one-Auth-session administrator policy at RLS.
-- Deploy only after the new application has been released and each active
-- administrator has completed a fresh login from the browser they want to bind.

begin;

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
