-- Prefer the server-recorded browser User-Agent for each active admin session.
-- Supabase Auth's user_agent may describe the auth client rather than the actual browser.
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
    coalesce(
      nullif(heartbeat.metadata ->> 'userAgent', ''),
      nullif(auth_session.user_agent, '')
    ) as user_agent,
    coalesce(
      host(auth_session.ip),
      nullif(heartbeat.metadata ->> 'ipAddress', '')
    ) as ip_address
  from auth.sessions as auth_session
  join public.users as app_user
    on app_user.id = auth_session.user_id
  left join lateral (
    select auth_log.metadata
    from public.auth_logs as auth_log
    where auth_log.user_id = auth_session.user_id
      and auth_log.activity_type = 'session_heartbeat'
      and auth_log.metadata ->> 'sessionId' = auth_session.id::text
    order by auth_log.created_at desc
    limit 1
  ) as heartbeat on true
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
