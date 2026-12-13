-- Enforce device-bound WebAuthn credentials on the server, not only in browser JavaScript.
-- Synced/multi-device passkeys are rejected using Supabase Auth's verified credential flags.

begin;

create or replace function public.is_admin_device_bound_passkey(
  p_user_id uuid,
  p_credential_id text
)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, pg_temp
as $function$
  select
    p_user_id is not null
    and p_credential_id is not null
    and p_credential_id ~ '^[A-Za-z0-9_-]{20,512}$'
    and exists (
      select 1
      from auth.webauthn_credentials as credential
      where credential.user_id = p_user_id
        and rtrim(
          translate(
            replace(encode(credential.credential_id, 'base64'), E'\\n', ''),
            '+/',
            '-_'
          ),
          '='
        ) = p_credential_id
        and credential.backup_eligible is false
        and credential.backed_up is false
    );
$function$;

revoke all on function public.is_admin_device_bound_passkey(uuid, text)
  from public, anon, authenticated;
grant execute on function public.is_admin_device_bound_passkey(uuid, text)
  to service_role;

commit;