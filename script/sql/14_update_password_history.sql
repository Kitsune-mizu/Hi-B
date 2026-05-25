-- =========================================
-- PASSWORD HISTORY TABLE
-- =========================================

create table if not exists public.password_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- =========================================
-- INDEXES
-- =========================================

create index if not exists idx_password_history_user_id
on public.password_history(user_id);

create index if not exists idx_password_history_created_at
on public.password_history(created_at desc);

-- =========================================
-- PERMISSIONS
-- =========================================

grant usage on schema public to authenticated;
grant usage on schema public to service_role;

grant select, insert
on public.password_history
to authenticated;

grant all
on public.password_history
to service_role;

-- =========================================
-- ENABLE RLS
-- =========================================

alter table public.password_history
enable row level security;

-- =========================================
-- DROP OLD POLICIES
-- =========================================

drop policy if exists "Users can view their own password history"
on public.password_history;

drop policy if exists "Users can insert their own password history"
on public.password_history;

drop policy if exists "Service role can view password history"
on public.password_history;

drop policy if exists "Service role can insert password history"
on public.password_history;

drop policy if exists "Users can update password history"
on public.password_history;

drop policy if exists "Users can delete password history"
on public.password_history;

-- =========================================
-- AUTHENTICATED USER POLICIES
-- =========================================

create policy "Users can view their own password history"
on public.password_history
for select
to authenticated
using (
  auth.uid() = user_id
);

create policy "Users can insert their own password history"
on public.password_history
for insert
to authenticated
with check (
  auth.uid() = user_id
);

-- =========================================
-- SERVICE ROLE POLICIES
-- =========================================

create policy "Service role can view password history"
on public.password_history
for select
to service_role
using (true);

create policy "Service role can insert password history"
on public.password_history
for insert
to service_role
with check (true);
