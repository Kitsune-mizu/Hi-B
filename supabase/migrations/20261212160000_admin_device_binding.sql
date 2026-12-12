-- One-device binding for administrator accounts.
-- The raw browser token is stored only in an HttpOnly cookie; the database stores
-- its SHA-256 hash. No client-facing role receives access to this table.

begin;

create table if not exists public.admin_device_links (
  user_id uuid primary key references public.users(id) on delete cascade,
  token_hash text not null check (token_hash ~ '^[a-f0-9]{64}
  device_label text not null default 'Unknown device',
  device_type text not null default 'desktop'
    check (device_type in ('desktop', 'mobile', 'tablet')),
  browser text not null default 'Browser',
  os text not null default 'Unknown OS',
  linked_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.admin_device_links enable row level security;

revoke all on table public.admin_device_links
  from public, anon, authenticated, service_role;
grant select, insert, update, delete
  on table public.admin_device_links to service_role;

comment on table public.admin_device_links is
  'Server-only single-device binding for administrator accounts. token_hash stores SHA-256 of an opaque HttpOnly browser token; session_id binds the authorized Supabase Auth session.';

-- RLS must also reject old JWTs that remain cryptographically valid after
-- another device is denied or the device link is removed. The current Auth
-- session_id is checked by every policy that relies on this helper.
create or replace function private.is_admin_safe()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, pg_temp
as $
  select
    auth.role() = 'service_role'
    or exists (
      select 1
      from public.users as u
      join public.admin_device_links as device_link
        on device_link.user_id = u.id
      where u.id = auth.uid()
        and u.role = 'admin'
        and device_link.session_id::text = coalesce(auth.jwt() ->> 'session_id', '')
    );
$;

revoke all on function private.is_admin_safe() from public, anon;
grant execute on function private.is_admin_safe() to authenticated, service_role;

commit;
),
  session_id uuid not null unique,
  device_label text not null default 'Unknown device',
  device_type text not null default 'desktop'
    check (device_type in ('desktop', 'mobile', 'tablet')),
  browser text not null default 'Browser',
  os text not null default 'Unknown OS',
  linked_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.admin_device_links enable row level security;

revoke all on table public.admin_device_links
  from public, anon, authenticated, service_role;
grant select, insert, update, delete
  on table public.admin_device_links to service_role;

comment on table public.admin_device_links is
  'Server-only single-device binding for administrator accounts. token_hash stores SHA-256 of an opaque HttpOnly browser token; never store the raw token here.';

commit;
