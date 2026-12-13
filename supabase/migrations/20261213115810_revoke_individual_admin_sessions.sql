-- Enforce individual admin-session revocation at the Auth session layer.
-- Deleting auth.sessions cascades to its refresh tokens and MFA session claims.

create or replace function public.revoke_admin_auth_session(
  p_user_id uuid,
  p_session_id uuid,
  p_current_session_id uuid,
  p_revoked_by uuid,
  p_device_label text
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, auth, public, pg_temp
as $function$
declare
  v_deleted integer;
begin
  if p_user_id is null
    or p_session_id is null
    or p_current_session_id is null
    or p_revoked_by is null
    or p_session_id = p_current_session_id
    or p_revoked_by <> p_user_id
  then
    return false;
  end if;

  if not exists (
    select 1
    from public.users as app_user
    where app_user.id = p_user_id
      and app_user.role = 'admin'
      and app_user.device_link_required is false
  ) then
    return false;
  end if;

  delete from auth.sessions as auth_session
  where auth_session.id = p_session_id
    and auth_session.user_id = p_user_id;

  get diagnostics v_deleted = row_count;
  if v_deleted <> 1 then
    return false;
  end if;

  insert into public.auth_logs (
    user_id,
    email,
    activity_type,
    metadata
  )
  select
    app_user.id,
    app_user.email,
    'session_signed_out',
    jsonb_build_object(
      'role', 'admin',
      'sessionId', p_session_id::text,
      'deviceLabel', left(coalesce(p_device_label, ''), 120),
      'revokedBy', p_revoked_by::text,
      'reason', 'admin_session_revoked'
    )
  from public.users as app_user
  where app_user.id = p_user_id;

  return true;
end;
$function$;

revoke all on function public.revoke_admin_auth_session(uuid, uuid, uuid, uuid, text)
  from public, anon, authenticated;
grant execute on function public.revoke_admin_auth_session(uuid, uuid, uuid, uuid, text)
  to service_role;

create or replace function public.is_current_admin_auth_session_active()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, auth, public, pg_temp
as $function$
  select exists (
    select 1
    from auth.sessions as auth_session
    join public.users as app_user
      on app_user.id = auth_session.user_id
    where auth_session.id = case
      when coalesce(auth.jwt() ->> 'session_id', '') ~*
        '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
      then (auth.jwt() ->> 'session_id')::uuid
      else null
    end
      and auth_session.user_id = auth.uid()
      and app_user.role = 'admin'
  );
$function$;

revoke all on function public.is_current_admin_auth_session_active()
  from public, anon;
grant execute on function public.is_current_admin_auth_session_active()
  to authenticated, service_role;

notify pgrst, 'reload schema';
