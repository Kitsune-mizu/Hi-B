-- Add a device-bound platform passkey as the recovery proof for linked admin devices.
-- The browser cookie remains the fast path; no passkey private key or biometric data
-- is stored in the application database.

begin;

alter table public.admin_device_links
  add column if not exists passkey_credential_id text,
  add column if not exists passkey_record_id uuid;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.admin_device_links'::regclass
      and conname = 'admin_device_links_passkey_pair_check'
  ) then
    alter table public.admin_device_links
      add constraint admin_device_links_passkey_pair_check
      check (
        (passkey_credential_id is null and passkey_record_id is null)
        or
        (passkey_credential_id is not null and passkey_record_id is not null)
      );
  end if;
end
$$;

create unique index if not exists admin_device_links_passkey_credential_id_uidx
  on public.admin_device_links (passkey_credential_id)
  where passkey_credential_id is not null;

comment on column public.admin_device_links.passkey_credential_id is
  'WebAuthn credential ID for the one platform authenticator trusted as this administrator device; never stores a private key.';
comment on column public.admin_device_links.passkey_record_id is
  'Supabase Auth passkey record UUID associated with passkey_credential_id.';

commit;
