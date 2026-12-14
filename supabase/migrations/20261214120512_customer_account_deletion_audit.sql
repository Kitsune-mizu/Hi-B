begin;

create table if not exists public.customer_account_deletion_audit (
  id uuid primary key default gen_random_uuid(),
  deleted_user_id uuid,
  email text not null,
  normalized_email text not null,
  status text not null
    check (status in ('pending', 'completed', 'failed')),
  initiated_by text not null
    check (initiated_by = 'customer_self_service'),
  requested_at timestamptz not null default now(),
  deleted_at timestamptz,
  failure_code text,
  constraint customer_account_deletion_completed_timestamp
    check (
      (status = 'completed' and deleted_at is not null)
      or (status <> 'completed' and deleted_at is null)
    ),
  constraint customer_account_deletion_failed_code
    check (
      (status = 'failed' and failure_code is not null)
      or (status <> 'failed' and failure_code is null)
    ),
  constraint customer_account_deletion_normalized_email
    check (normalized_email = lower(btrim(normalized_email)))
);

create unique index if not exists customer_account_deletion_reservation_idx
  on public.customer_account_deletion_audit (normalized_email)
  where status in ('pending', 'completed');

create index if not exists customer_account_deletion_requested_at_idx
  on public.customer_account_deletion_audit (requested_at desc);

alter table public.customer_account_deletion_audit enable row level security;

revoke all on table public.customer_account_deletion_audit
  from public, anon, authenticated, service_role;

grant select, insert, update on table public.customer_account_deletion_audit
  to service_role;

create or replace function private.reject_reserved_customer_deletion_email()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, pg_temp
as $$
begin
  if new.email is null then
    return new;
  end if;

  if exists (
    select 1
    from public.customer_account_deletion_audit as deletion_audit
    where deletion_audit.normalized_email = lower(btrim(new.email))
      and deletion_audit.status in ('pending', 'completed')
  ) then
    raise exception using
      errcode = 'P0001',
      message = 'CUSTOMER_DELETED_EMAIL_RESERVED';
  end if;

  return new;
end;
$$;

revoke all on function private.reject_reserved_customer_deletion_email()
  from public, anon, authenticated, service_role;

drop trigger if exists enforce_customer_account_deletion_email_reservation
  on auth.users;

create trigger enforce_customer_account_deletion_email_reservation
before insert or update of email on auth.users
for each row execute function private.reject_reserved_customer_deletion_email();

with normalized_auth_logs as (
  select
    email,
    lower(btrim(email)) as normalized_email,
    created_at
  from public.auth_logs
  where activity_type = 'customer_account_deleted'
    and metadata ->> 'initiatedBy' = 'customer_self_service'
    and email is not null
    and btrim(email) <> ''
),
historical_deletion_candidates as (
  select distinct on (normalized_email)
    email,
    normalized_email,
    created_at
  from normalized_auth_logs
  order by normalized_email, created_at desc
)
insert into public.customer_account_deletion_audit (
  deleted_user_id,
  email,
  normalized_email,
  status,
  initiated_by,
  requested_at,
  deleted_at,
  failure_code
)
select
  null,
  candidate.email,
  candidate.normalized_email,
  'completed',
  'customer_self_service',
  candidate.created_at,
  candidate.created_at,
  null
from historical_deletion_candidates as candidate
where not exists (
  select 1
  from auth.users as active_user
  where lower(btrim(active_user.email)) = candidate.normalized_email
)
on conflict (normalized_email)
where status in ('pending', 'completed')
do nothing;

commit;