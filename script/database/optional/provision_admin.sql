-- =====================================================
-- PROVISION_ADMIN.SQL  [PRODUCTION ONLY]
-- Hikaru Bouken – E-Commerce System
-- =====================================================
-- Purpose : Provision production admin and verified customer accounts.
--           Test accounts are maintained separately in seed_development.sql.
--
-- Run only after files 01–04 are installed; this file is an optional manual operation.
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
set search_path = pg_catalog, pg_temp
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