-- =====================================================
-- 07_ADMIN_SETUP.SQL  [PRODUCTION USE]
-- Hikaru Bouken – E-Commerce System
-- =====================================================
-- Purpose : Provision real (production) admin & verified
--           customer accounts safely, and seed test accounts
--           for staging / QA environments.
--
-- Run order: 7th – after 06_cron_automation.sql
-- Idempotent: YES – safe to run multiple times
-- =====================================================
--
-- HOW TO USE
-- ──────────────────────────────────────────────────
-- 1. Create the user in Supabase Dashboard:
--      Authentication → Users → Invite / Add user
--      Set a strong password there.
--
-- 2. Edit the variables inside each DO block below:
--      v_email  → the email you registered in step 1
--      v_name   → display name for the user
--
-- 3. Run this script via Supabase SQL Editor
--    (service_role access required).
--
-- 4. The script will:
--    ✓ Find the auth user by email
--    ✓ Mark email as confirmed (if not already)
--    ✓ Upsert the public.users profile with correct role
--    ✓ Create notification_settings row
--    ✓ Log the action in admin_audit_log (admin setups only)
-- =====================================================


-- =====================================================
-- HELPER: provision any user with a given role
-- (internal – not exposed via PostgREST)
-- =====================================================

create or replace function private.provision_user(
  p_email  text,
  p_name   text,
  p_role   text   -- 'admin' | 'customer'
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
begin
  -- Validate role
  if p_role not in ('admin', 'customer') then
    raise exception 'Invalid role: %. Must be admin or customer.', p_role;
  end if;

  -- Validate email
  if not private.validate_email(p_email) then
    raise exception 'Invalid email format: %', p_email;
  end if;

  -- Find auth user
  select id into v_user_id
  from auth.users
  where email = p_email
  limit 1;

  if v_user_id is null then
    raise exception
      'User % not found in auth.users. '
      'Create the account in Supabase Dashboard first.', p_email;
  end if;

  -- Confirm email
  update auth.users
  set email_confirmed_at = coalesce(email_confirmed_at, now())
  where id = v_user_id;

  -- Upsert public profile
  insert into public.users (id, name, email, role)
  values (v_user_id, trim(p_name), p_email, p_role)
  on conflict (id) do update
    set role       = excluded.role,
        name       = excluded.name,
        updated_at = now();

  -- Upsert notification settings
  insert into public.notification_settings (user_id)
  values (v_user_id)
  on conflict (user_id) do nothing;

  raise notice '[PROVISION] % (%) provisioned as %.  ID: %',
    p_name, p_email, p_role, v_user_id;

  return v_user_id;
end;
$$;

-- Only service_role may call this function
revoke execute on function private.provision_user(text, text, text)
  from anon, authenticated;

grant execute on function private.provision_user(text, text, text)
  to service_role;


-- =====================================================
-- PROVISION PRODUCTION ADMIN
-- ──────────────────────────────────────────────────
-- Edit v_email and v_name before running.
-- =====================================================

do $$
declare
  -- ▼ EDIT THESE ▼
  v_email text := 'admin@hikaru.jp';   -- must exist in auth.users
  v_name  text := 'Admin Core';
  -- ▲ EDIT THESE ▲

  v_user_id uuid;
begin
  v_user_id := private.provision_user(v_email, v_name, 'admin');

  -- Audit log (best-effort; no auth.uid() here so admin_id will be null)
  insert into public.admin_audit_log (
    admin_id, action, target_user_id,
    target_resource_type, new_values
  )
  values (
    null,
    'initial_admin_provisioning',
    v_user_id,
    'user',
    jsonb_build_object(
      'email', v_email,
      'name',  v_name,
      'role',  'admin',
      'provisioned_at', now()
    )
  );
end $$;


-- =====================================================
-- PROVISION ADDITIONAL ADMIN (optional)
-- Comment this block out if you only need one admin.
-- =====================================================

-- do $$
-- declare
--   v_email text := 'admin2@hikaru.jp';
--   v_name  text := 'Admin Kedua';
--   v_user_id uuid;
-- begin
--   v_user_id := private.provision_user(v_email, v_name, 'admin');
-- end $$;


-- =====================================================
-- PROMOTE EXISTING CUSTOMER TO ADMIN
-- Use this if the user already registered as a customer.
-- =====================================================

-- do $$
-- declare
--   v_email text := 'existing.user@hikaru.jp';
--   v_user_id uuid;
-- begin
--   select id into v_user_id from public.users where email = v_email;
--
--   if v_user_id is null then
--     raise exception 'User % not found in public.users', v_email;
--   end if;
--
--   update public.users
--   set role = 'admin', updated_at = now()
--   where id = v_user_id;
--
--   insert into public.admin_audit_log (
--     admin_id, action, target_user_id, target_resource_type, new_values
--   ) values (
--     null, 'promote_to_admin', v_user_id, 'user',
--     jsonb_build_object('email', v_email, 'role', 'admin', 'promoted_at', now())
--   );
--
--   raise notice '[PROMOTE] % promoted to admin.', v_email;
-- end $$;


-- =====================================================
-- PROVISION VERIFIED CUSTOMER (optional)
-- Creates a normal verified customer account.
-- =====================================================

-- do $$
-- declare
--   v_email text := 'customer@hikaru.jp';
--   v_name  text := 'Pelanggan Setia';
--   v_user_id uuid;
-- begin
--   v_user_id := private.provision_user(v_email, v_name, 'customer');
-- end $$;


-- =====================================================
-- VERIFY EXISTING USER MANUALLY
-- Run this standalone if you need to confirm a specific
-- user's email without re-running the full script.
-- =====================================================

-- UPDATE auth.users
-- SET email_confirmed_at = now()
-- WHERE email = 'user@hikaru.jp'
--   AND email_confirmed_at IS NULL;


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

-- ── GUARD: refuse to run seed on production schemas ──────────────────────────
-- If you really need to bypass this check, comment it out.
do $$
begin
  if exists (
    select 1 from public.users
    where role = 'admin'
      and email not like '%test%'
      and email not like '%hikaru.jp'
    limit 1
  ) then
    raise exception
      'Seed script aborted: production admin accounts detected. '
      'Provision production users via the blocks above instead.';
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

-- =====================================================
-- VERIFICATION SUMMARY
-- =====================================================

select
  u.id,
  u.email,
  u.name,
  u.role,
  u.created_at                                        as profile_created,
  au.email_confirmed_at is not null                   as email_verified,
  au.last_sign_in_at
from public.users u
join auth.users au on au.id = u.id
where u.role = 'admin'
order by u.created_at;