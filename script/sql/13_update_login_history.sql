-- =========================================
-- LOGIN HISTORY TABLE
-- =========================================

create table if not exists public.login_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- =========================================
-- INDEXES
-- =========================================

create index if not exists idx_login_history_user_id
on public.login_history(user_id);

create index if not exists idx_login_history_created_at
on public.login_history(created_at desc);

-- =========================================
-- PERMISSIONS
-- =========================================

grant usage on schema public to authenticated;
grant usage on schema public to service_role;

grant select, insert
on public.login_history
to authenticated;

grant all
on public.login_history
to service_role;

-- =========================================
-- ENABLE RLS
-- =========================================

alter table public.login_history
enable row level security;

-- =========================================
-- DROP OLD POLICIES
-- =========================================

drop policy if exists "Users can view their own login history"
on public.login_history;

drop policy if exists "Users can insert their own login history"
on public.login_history;

drop policy if exists "Service role can view login history"
on public.login_history;

drop policy if exists "Service role can insert login history"
on public.login_history;

drop policy if exists "Users can update login history"
on public.login_history;

drop policy if exists "Users can delete login history"
on public.login_history;

-- =========================================
-- AUTHENTICATED USER POLICIES
-- =========================================

create policy "Users can view their own login history"
on public.login_history
for select
to authenticated
using (
  auth.uid() = user_id
);

create policy "Users can insert their own login history"
on public.login_history
for insert
to authenticated
with check (
  auth.uid() = user_id
);

-- =========================================
-- SERVICE ROLE POLICIES
-- =========================================

create policy "Service role can view login history"
on public.login_history
for select
to service_role
using (true);

create policy "Service role can insert login history"
on public.login_history
for insert
to service_role
with check (true);