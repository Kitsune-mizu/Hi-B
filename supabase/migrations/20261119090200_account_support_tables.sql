-- Hikaru Bouken database rebuild (draft)
-- Purpose: define account settings, metadata-only payment methods, notifications,
-- and restricted event/history storage.
-- Depends on: 20261119090100_core_tables.sql.
-- Notification preference fields intentionally have no defaults and allow NULL.
-- NULL means unset/unknown, not a preference chosen by the user.
-- Full PAN/CVV and payment provider tokens are not stored.

create table if not exists public.payment_methods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  method_type text not null,
  card_last_four text
    check (card_last_four is null or card_last_four ~ '^[0-9]{4}$'),
  card_holder_name text,
  card_type text,
  expiry_month smallint
    check (expiry_month is null or expiry_month between 1 and 12),
  expiry_year smallint
    check (expiry_year is null or expiry_year between 2000 and 9999),
  is_default boolean not null default false,
  is_active boolean not null default true,
  card_number text generated always as (
    case
      when card_last_four is null then null
      else '****-****-****-' || card_last_four
    end
  ) stored,
  card_holder text generated always as (card_holder_name) stored,
  card_brand text generated always as (card_type) stored,
  expiry_date text generated always as (
    case
      when expiry_month is null or expiry_year is null then null
      else lpad(expiry_month::text, 2, '0') || '/' ||
           right(expiry_year::text, 2)
    end
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint payment_methods_expiry_pair check (
    (expiry_month is null) = (expiry_year is null)
  )
);

create unique index if not exists payment_methods_one_default_per_user
  on public.payment_methods (user_id)
  where is_default;
create index if not exists payment_methods_user_created_idx
  on public.payment_methods (user_id, created_at desc);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  title text,
  message text not null,
  link text,
  category text,
  priority text,
  type text,
  metadata jsonb,
  read_status boolean not null default false,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_created_idx
  on public.notifications (user_id, created_at desc);
create index if not exists notifications_user_unread_idx
  on public.notifications (user_id, created_at desc)
  where not read_status;

create table if not exists public.notification_settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique
    references public.users (id) on delete cascade,
  email_new_order boolean,
  email_order_confirmed boolean,
  email_order_preparing boolean,
  email_order_shipped boolean,
  email_order_delivered boolean,
  email_product_update boolean,
  email_low_stock boolean,
  email_promotional boolean,
  app_new_order boolean,
  app_order_confirmed boolean,
  app_order_preparing boolean,
  app_order_shipped boolean,
  app_order_delivered boolean,
  app_product_update boolean,
  app_low_stock boolean,
  app_promotional boolean,
  push_orders boolean,
  push_promotions boolean,
  email_frequency text
    check (email_frequency is null or email_frequency in (
      'immediate', 'daily', 'weekly', 'never'
    )),
  newsletter_subscribed boolean,
  communication_language text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.login_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.password_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.auth_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users (id) on delete set null,
  email text not null,
  activity_type text not null,
  metadata jsonb not null default '{}'::jsonb,
  user_agent text,
  ip_address text,
  created_at timestamptz not null default now()
);

create table if not exists public.verification_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users (id) on delete set null,
  event_type text not null,
  status text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references public.users (id) on delete set null,
  action text not null,
  target_resource_type text,
  target_resource_id text,
  target_user_id uuid references public.users (id) on delete set null,
  old_values jsonb,
  new_values jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  event_type text not null,
  severity text not null default 'low'
    check (severity in ('low', 'medium', 'high')),
  details jsonb not null,
  ip_address text,
  source text,
  created_at timestamptz not null default now()
);

create index if not exists login_history_user_created_idx
  on public.login_history (user_id, created_at desc);
create index if not exists password_history_user_created_idx
  on public.password_history (user_id, created_at desc);
create index if not exists auth_logs_created_idx on public.auth_logs (created_at desc);
create index if not exists verification_logs_created_idx
  on public.verification_logs (created_at desc);
create index if not exists admin_audit_log_created_idx
  on public.admin_audit_log (created_at desc);
create index if not exists admin_audit_log_target_idx
  on public.admin_audit_log (target_user_id, created_at desc);
create index if not exists audit_logs_created_idx on public.audit_logs (created_at desc);

alter table public.payment_methods enable row level security;
alter table public.notifications enable row level security;
alter table public.notification_settings enable row level security;
alter table public.login_history enable row level security;
alter table public.password_history enable row level security;
alter table public.auth_logs enable row level security;
alter table public.verification_logs enable row level security;
alter table public.admin_audit_log enable row level security;
alter table public.audit_logs enable row level security;
