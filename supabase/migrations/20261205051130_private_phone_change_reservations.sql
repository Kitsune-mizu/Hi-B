-- =========================================================
-- PRIVATE PHONE-CHANGE OTP RESERVATIONS
-- =========================================================
-- Reserve each pending phone target for a single account while Supabase
-- Auth sends and validates its phone_change OTP. Do not modify auth.users.

CREATE TABLE IF NOT EXISTS private.phone_change_reservations (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  phone_number text NOT NULL UNIQUE
    CHECK (phone_number ~ '^\+?[1-9][0-9]{6,14}$'),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

REVOKE ALL ON TABLE private.phone_change_reservations
  FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE private.phone_change_reservations TO service_role;

CREATE OR REPLACE FUNCTION public.reserve_auth_phone_change(
  p_user_id uuid,
  p_phone_number text,
  p_ttl_minutes integer DEFAULT 65
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, private
AS $function$
DECLARE
  v_ttl_minutes integer := greatest(1, least(coalesce(p_ttl_minutes, 65), 120));
BEGIN
  IF p_user_id IS NULL
    OR p_phone_number IS NULL
    OR p_phone_number !~ '^\+?[1-9][0-9]{6,14}$'
  THEN
    RAISE EXCEPTION 'INVALID_PHONE_RESERVATION';
  END IF;

  PERFORM pg_advisory_xact_lock(
    hashtextextended('auth-phone-change:' || p_phone_number, 0)
  );

  DELETE FROM private.phone_change_reservations
  WHERE expires_at <= now();

  -- A user may have only one active pending number. Replacing a request
  -- releases that user's previous reservation before acquiring the new one.
  DELETE FROM private.phone_change_reservations
  WHERE user_id = p_user_id;

  BEGIN
    INSERT INTO private.phone_change_reservations (
      user_id, phone_number, expires_at
    )
    VALUES (
      p_user_id,
      p_phone_number,
      now() + make_interval(mins => v_ttl_minutes)
    );
  EXCEPTION WHEN unique_violation THEN
    RETURN false;
  END;

  RETURN true;
END;
$function$;

CREATE OR REPLACE FUNCTION public.release_auth_phone_change(
  p_user_id uuid,
  p_phone_number text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, private
AS $function$
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'INVALID_PHONE_RESERVATION_USER';
  END IF;

  DELETE FROM private.phone_change_reservations
  WHERE user_id = p_user_id
    AND (p_phone_number IS NULL OR phone_number = p_phone_number);

  RETURN FOUND;
END;
$function$;

ALTER FUNCTION public.reserve_auth_phone_change(uuid, text, integer) OWNER TO postgres;
ALTER FUNCTION public.release_auth_phone_change(uuid, text) OWNER TO postgres;

REVOKE ALL ON FUNCTION public.reserve_auth_phone_change(uuid, text, integer)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.release_auth_phone_change(uuid, text)
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.reserve_auth_phone_change(uuid, text, integer)
  TO service_role;
GRANT EXECUTE ON FUNCTION public.release_auth_phone_change(uuid, text)
  TO service_role;

NOTIFY pgrst, 'reload schema';
