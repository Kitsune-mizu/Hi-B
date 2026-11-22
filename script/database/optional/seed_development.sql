-- =====================================================
-- SEED_DEVELOPMENT.SQL  [LOCAL / STAGING / QA ONLY]
-- Hikaru Bouken – E-Commerce System
-- =====================================================
-- Purpose: Create/sync test admin and customer accounts.
-- Do NOT run this file in production.
-- Test users must first be created in Supabase Auth Dashboard.
-- =====================================================

-- =====================================================
-- SEED TEST ACCOUNTS  [TESTING / STAGING ONLY]
-- =====================================================
-- HOW TO USE
-- ──────────────────────────────────────────────────
-- STEP A – Create test users in Supabase Dashboard:
--   Authentication → Users → Invite / Add user
--
--   Test Admin:
--     Email    : admin-test@hikaru.jp
--     Password : (set in dashboard)
--     ✓ Mark email as confirmed
--
--   Test Customer:
--     Email    : customer-test@hikaru.jp
--     Password : (set in dashboard)
--     ✓ Mark email as confirmed
--
-- STEP B – Run this script.
--   It will find those auth users and:
--     • Sync their profile into public.users
--     • Set correct role  (admin / customer)
--     • Mark email as verified in auth.users
--     • Insert notification settings
-- =====================================================

-- ── GUARD: fail closed unless the caller explicitly marks this session as non-production.
-- Run SET app.seed_environment = 'staging'; in the SAME database session before this file.
-- This is an accidental-execution guard, not a substitute for using an isolated staging project.
do $$
declare
  v_environment text := lower(coalesce(current_setting('app.seed_environment', true), ''));
begin
  if v_environment not in ('local', 'development', 'staging', 'qa', 'test') then
    raise exception
      'Seed script aborted: set app.seed_environment to local/development/staging/qa/test in this same session.';
  end if;

  if exists (
    select 1
    from public.users
    where role = 'admin'
      and email is distinct from 'admin-test@hikaru.jp'
  ) then
    raise exception
      'Seed script aborted: a non-test admin account exists. Use an isolated test database.';
  end if;
end $$;

-- ── Sync test admin user ──────────────────────────────────────────────────────

do $$
declare
  v_admin_id uuid;
begin
  -- Look up the auth user created via Supabase Dashboard
  select id into v_admin_id
  from auth.users
  where email = 'admin-test@hikaru.jp'
  limit 1;

  if v_admin_id is null then
    raise notice
      '[SEED] Test admin not found in auth.users. '
      'Create admin-test@hikaru.jp in the Supabase Dashboard first.';
    return;
  end if;

  -- Ensure email is verified so the account is usable
  update auth.users
  set email_confirmed_at = coalesce(email_confirmed_at, now())
  where id = v_admin_id;

  -- Upsert into public.users with role = admin
  insert into public.users (id, name, email, role)
  values (v_admin_id, 'Test Admin', 'admin-test@hikaru.jp', 'admin')
  on conflict (id) do update
    set role       = 'admin',
        name       = 'Test Admin',
        updated_at = now();

  -- Ensure notification settings row exists
  insert into public.notification_settings (user_id)
  values (v_admin_id)
  on conflict (user_id) do nothing;

  raise notice '[SEED] Test admin ready: %', v_admin_id;
end $$;

-- ── Sync test customer user ───────────────────────────────────────────────────

do $$
declare
  v_customer_id uuid;
begin
  select id into v_customer_id
  from auth.users
  where email = 'customer-test@hikaru.jp'
  limit 1;

  if v_customer_id is null then
    raise notice
      '[SEED] Test customer not found in auth.users. '
      'Create customer-test@hikaru.jp in the Supabase Dashboard first.';
    return;
  end if;

  update auth.users
  set email_confirmed_at = coalesce(email_confirmed_at, now())
  where id = v_customer_id;

  insert into public.users (id, name, email, role)
  values (v_customer_id, 'Test Customer', 'customer-test@hikaru.jp', 'customer')
  on conflict (id) do update
    set role       = 'customer',
        name       = 'Test Customer',
        updated_at = now();

  insert into public.notification_settings (user_id, email_notifications, order_updates, promotions)
  values (v_customer_id, true, true, false)
  on conflict (user_id) do nothing;

  raise notice '[SEED] Test customer ready: %', v_customer_id;
end $$;
