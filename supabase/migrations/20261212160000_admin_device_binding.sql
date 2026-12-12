-- One-device binding for administrator accounts.
-- The raw browser token is stored only in an HttpOnly cookie; the database stores
-- its SHA-256 hash. No client-facing role receives access to this table.

begin;

create table if not exists public.admin_device_links (
  user_id uuid primary key references public.users(id) on delete cascade,
  token_hash text not null check (token_hash ~ '^[a-f0-9]{64}$'),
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
