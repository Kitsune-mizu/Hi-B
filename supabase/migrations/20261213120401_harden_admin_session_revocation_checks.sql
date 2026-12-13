-- Remove the authenticated SECURITY DEFINER warning while retaining strict session enforcement.
create table if not exists public.admin_session_revocations (
  session_id uuid primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  revoked_at timestamptz not null default now(),
  revoked_by uuid not null references public.users(id),
  device_label text not null default ''
);

create index if not exists admin_session_revocations_user_revoked_idx
  on public.admin_session_revocations (user_id, revoked_at desc);

alter table public.admin_session_revocations enable row level security;

revoke all on table public.admin_session_revocations from public, anon;
grant select on table public.admin_session_revocations to authenticated;
grant all on table public.admin_session_revocations to service_role;

drop policy if exists "admin_session_revocations_read_own"
  on public.admin_session_revocations;
create policy "admin_session_revocations_read_own"
  on public.admin_session_revocations
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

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
  v_device_label text := left(coalesce(p_device_label, ''), 120);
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

  insert into public.admin_session_revocations (
    session_id,
    user_id,
    revoked_by,
    device_label
  )
  values (
    p_session_id,
    p_user_id,
    p_revoked_by,
    v_device_label
  );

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
      'deviceLabel', v_device_label,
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
security invoker
set search_path = pg_catalog, auth, public, pg_temp
as $function$
  select exists (
    select 1
    from public.users as app_user
    where app_user.id = (select auth.uid())
      and app_user.role = 'admin'
      and case
        when coalesce((select auth.jwt() ->> 'session_id'), '') ~*
          '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
        then not exists (
          select 1
          from public.admin_session_revocations as revoked
          where revoked.session_id = (select (auth.jwt() ->> 'session_id')::uuid)
            and revoked.user_id = (select auth.uid())
        )
        else false
      end
  );
$function$;

revoke all on function public.is_current_admin_auth_session_active()
  from public, anon;
grant execute on function public.is_current_admin_auth_session_active()
  to authenticated, service_role;

notify pgrst, 'reload schema';
