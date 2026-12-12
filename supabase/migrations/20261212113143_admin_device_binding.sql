-- One-device binding for administrator accounts.
-- The raw browser token is stored only in an HttpOnly cookie; the database stores
-- its SHA-256 hash and the currently authorized Supabase Auth session id.
-- This additive migration is deployed before the application rollout. It does
-- not yet change private.is_admin_safe(), so existing production admins retain
-- access until the new application is deployed and the first device is bound.

begin;

create table if not exists public.admin_device_links (
  user_id uuid primary key references public.users(id) on delete cascade,
  token_hash text not null check (token_hash ~ '^[a-f0-9]{64}$'),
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
  'Server-only administrator device binding. Stores a token hash, never the raw browser token, and binds the device to an Auth session.';

commit;
