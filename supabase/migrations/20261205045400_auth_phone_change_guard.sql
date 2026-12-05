-- =========================================================
-- AUTH PHONE CHANGE UNIQUENESS AND PENDING-OTP LIFECYCLE
-- =========================================================
-- A pending phone_change value must belong to at most one auth user.
-- This protects the phone_change OTP lookup from ambiguous targets.
-- Existing duplicate targets are not silently modified by this migration.

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM auth.users
    WHERE coalesce(phone_change, '') <> ''
    GROUP BY phone_change
    HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION
      'Cannot enforce unique pending phone changes: duplicate auth.users.phone_change values exist';
  END IF;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS auth_users_phone_change_unique_idx
  ON auth.users (phone_change)
  WHERE phone_change <> '';

CREATE OR REPLACE FUNCTION public.prepare_auth_phone_change(
  p_user_id uuid,
  p_phone text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
BEGIN
  IF p_user_id IS NULL
    OR p_phone IS NULL
    OR p_phone !~ '^\+?[1-9][0-9]{6,14}$'
  THEN
    RAISE EXCEPTION 'INVALID_PHONE_CHANGE_REQUEST';
  END IF;

  PERFORM pg_advisory_xact_lock(
    hashtextextended('auth-phone-change:' || p_phone, 0)
  );

  -- Invalidate this user's previous pending phone OTP before a new request.
  UPDATE auth.users
  SET
    phone_change = '',
    phone_change_token = '',
    phone_change_sent_at = NULL
  WHERE id = p_user_id
    AND phone_change <> '';

  -- Supabase phone-change OTPs expire after one hour by default.
  -- Release only stale reservations for this target number.
  UPDATE auth.users
  SET
    phone_change = '',
    phone_change_token = '',
    phone_change_sent_at = NULL
  WHERE phone_change = p_phone
    AND id <> p_user_id
    AND (
      phone_change_sent_at IS NULL
      OR phone_change_sent_at <= now() - interval '1 hour'
    );

  IF NOT EXISTS (
    SELECT 1 FROM auth.users WHERE id = p_user_id
  ) THEN
    RAISE EXCEPTION 'AUTH_USER_NOT_FOUND';
  END IF;

  RETURN NOT EXISTS (
    SELECT 1
    FROM auth.users
    WHERE phone_change = p_phone
      AND id <> p_user_id
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.cancel_auth_phone_change(
  p_user_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED';
  END IF;

  UPDATE auth.users
  SET
    phone_change = '',
    phone_change_token = '',
    phone_change_sent_at = NULL
  WHERE id = p_user_id;

  RETURN FOUND;
END;
$function$;

ALTER FUNCTION public.prepare_auth_phone_change(uuid, text) OWNER TO postgres;
ALTER FUNCTION public.cancel_auth_phone_change(uuid) OWNER TO postgres;

REVOKE ALL ON FUNCTION public.prepare_auth_phone_change(uuid, text)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cancel_auth_phone_change(uuid)
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.prepare_auth_phone_change(uuid, text)
  TO service_role;
GRANT EXECUTE ON FUNCTION public.cancel_auth_phone_change(uuid)
  TO service_role;

NOTIFY pgrst, 'reload schema';
