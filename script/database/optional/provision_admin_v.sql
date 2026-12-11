-- Hi-B: promote an existing, verified Supabase Auth user to admin.
--
-- Usage:
-- 1. Create the user through Supabase Dashboard > Authentication > Users.
-- 2. Have the user verify their email.
-- 3. Replace the email and name values in BOTH marked locations below.
-- 4. Run this file in the Supabase SQL Editor using the project owner context.
--
-- This script intentionally does not insert into auth.users, force email
-- verification, redefine provisioning functions, or update public.users.role
-- directly. It delegates role changes to the trusted public.provision_user()
-- function installed by migration 20261119090300_trusted_functions_and_triggers.sql.
-- That function enforces the role-change guard and writes the audit event.
--
-- Safe to re-run for the same account (idempotent role/profile upsert).

BEGIN;

DO $promote_admin$
DECLARE
  v_email text := lower(btrim('GANTI_DENGAN_EMAIL_AKUN'));
  v_name  text := btrim('NAMA_ADMIN');
  v_user_id uuid;
  v_email_confirmed_at timestamptz;
BEGIN
  IF v_email = '' OR v_email = 'ganti_dengan_email_akun' OR position('@' IN v_email) = 0 THEN
    RAISE EXCEPTION 'Set v_email ke email akun Auth yang benar sebelum menjalankan script.';
  END IF;

  IF v_name = '' OR v_name = 'NAMA_ADMIN' THEN
    RAISE EXCEPTION 'Set v_name ke nama admin sebelum menjalankan script.';
  END IF;

  SELECT au.id, au.email_confirmed_at
    INTO v_user_id, v_email_confirmed_at
    FROM auth.users AS au
   WHERE lower(au.email) = v_email;

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Akun % tidak ditemukan di auth.users. Buat akun melalui Supabase Auth terlebih dahulu.', v_email;
  END IF;

  IF v_email_confirmed_at IS NULL THEN
    RAISE EXCEPTION 'Email % belum diverifikasi. Verifikasi email sebelum memberi role admin.', v_email;
  END IF;

  -- The canonical trusted function sets hibi.role_change_authorized,
  -- upserts public.users + notification_settings, and writes admin_audit_log.
  PERFORM public.provision_user(v_user_id, v_name, 'admin');

  RAISE NOTICE 'Akun % (%) berhasil dipromosikan menjadi admin.', v_email, v_user_id;
END;
$promote_admin$;

COMMIT;

-- Verify the resulting role. Replace the email here with the same account email.
SELECT
  au.id,
  au.email,
  u.name,
  u.role,
  (au.email_confirmed_at IS NOT NULL) AS email_verified,
  au.last_sign_in_at
FROM auth.users AS au
JOIN public.users AS u ON u.id = au.id
WHERE lower(au.email) = lower('GANTI_DENGAN_EMAIL_AKUN');
