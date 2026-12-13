-- Use Supabase Auth's per-session timestamps as the canonical source for admin session ordering.
create or replace function public.get_admin_auth_session_telemetry(
  p_user_id uuid
)
returns table (
  session_id uuid,
  created_at timestamptz,
  last_active_at timestamptz,
  user_agent text,
  ip_address text
)
language sql
stable
security definer
set search_path = pg_catalog, auth, public, pg_temp
as $function$
  select
    auth_session.id as session_id,
    coalesce(
      auth_session.created_at,
      auth_session.updated_at,
      auth_session.refreshed_at at time zone 'UTC'
    ) as created_at,
    coalesce(
      auth_session.refreshed_at at time zone 'UTC',
      auth_session.updated_at,
      auth_session.created_at
    ) as last_active_at,
    auth_session.user_agent,
    host(auth_session.ip) as ip_address
  from auth.sessions as auth_session
  join public.users as app_user
    on app_user.id = auth_session.user_id
  where auth_session.user_id = p_user_id
    and app_user.role = 'admin'
    and app_user.device_link_required is false
  order by
    coalesce(
      auth_session.created_at,
      auth_session.updated_at,
      auth_session.refreshed_at at time zone 'UTC'
    ) asc,
    auth_session.id asc;
$function$;

revoke all on function public.get_admin_auth_session_telemetry(uuid)
  from public, anon, authenticated;
grant execute on function public.get_admin_auth_session_telemetry(uuid)
  to service_role;

notify pgrst, 'reload schema';
