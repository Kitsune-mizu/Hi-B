-- PostgreSQL regex quantifiers are capped at 255; validate the public key
-- credential ID using length + an invalid-character check instead.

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
    and length(p_credential_id) between 20 and 512
    and p_credential_id !~ '[^A-Za-z0-9_-]'
    and exists (
      select 1
      from auth.webauthn_credentials as credential
      where credential.user_id = p_user_id
        and rtrim(
          translate(
            replace(encode(credential.credential_id, 'base64'), chr(10), ''),
            '+/',
            '-_'
          ),
          '='
        ) = p_credential_id
        and credential.backup_eligible is false
        and credential.backed_up is false
    );
$function$;

notify pgrst, 'reload schema';