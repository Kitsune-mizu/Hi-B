-- =========================================================
-- ATOMIC AUTHENTICATION SECURITY ATTEMPT GATES
-- =========================================================
-- Serializes password-gate checks and writes per user/scope so
-- concurrent requests cannot bypass the configured attempt count.

CREATE OR REPLACE FUNCTION public.record_auth_security_attempt(
  p_user_id uuid,
  p_email text,
  p_scope text,
  p_outcome text,
  p_max_attempts integer,
  p_lockout_minutes integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_failure_event text;
  v_success_event text;
  v_lockout_event text;
  v_max_attempts integer := greatest(1, least(coalesce(p_max_attempts, 3), 20));
  v_lockout_minutes integer := greatest(1, least(coalesce(p_lockout_minutes, 30), 1440));
  v_failures integer := 0;
  v_expires_at timestamptz;
  v_event record;
BEGIN
  IF p_user_id IS NULL OR p_email IS NULL OR length(p_email) = 0 THEN
    RAISE EXCEPTION 'INVALID_SECURITY_ATTEMPT_SUBJECT';
  END IF;

  IF p_outcome NOT IN ('check', 'failed', 'success') THEN
    RAISE EXCEPTION 'INVALID_SECURITY_ATTEMPT_OUTCOME';
  END IF;

  IF p_scope = 'profile_sensitive_password' THEN
    v_failure_event := 'profile_sensitive_password_failed';
    v_success_event := 'profile_sensitive_password_success';
    v_lockout_event := 'profile_sensitive_password_lockout';
  ELSIF p_scope = 'account_delete_verify' THEN
    v_failure_event := 'account_delete_verify_failed';
    v_success_event := 'account_delete_verify_success';
    v_lockout_event := 'account_delete_verify_lockout';
  ELSE
    RAISE EXCEPTION 'INVALID_SECURITY_ATTEMPT_SCOPE';
  END IF;

  PERFORM pg_advisory_xact_lock(
    hashtextextended(p_user_id::text || ':' || p_scope, 0)
  );

  FOR v_event IN
    SELECT activity_type, metadata
    FROM public.auth_logs
    WHERE user_id = p_user_id
      AND activity_type IN (v_failure_event, v_success_event, v_lockout_event)
    ORDER BY created_at DESC
    LIMIT 30
  LOOP
    IF v_event.activity_type = v_lockout_event THEN
      BEGIN
        v_expires_at := nullif(v_event.metadata ->> 'expiresAt', '')::timestamptz;
      EXCEPTION WHEN OTHERS THEN
        v_expires_at := NULL;
      END;

      IF v_expires_at IS NOT NULL AND v_expires_at > now() THEN
        RETURN jsonb_build_object(
          'status', 'locked',
          'lockedUntil', v_expires_at,
          'failedAttempts', v_max_attempts
        );
      END IF;
      EXIT;
    END IF;

    IF v_event.activity_type = v_success_event THEN
      EXIT;
    END IF;

    IF v_event.activity_type = v_failure_event THEN
      v_failures := v_failures + 1;
    END IF;
  END LOOP;

  IF p_outcome = 'check' THEN
    RETURN jsonb_build_object(
      'status', 'ready',
      'lockedUntil', NULL,
      'failedAttempts', v_failures
    );
  END IF;

  IF p_outcome = 'success' THEN
    INSERT INTO public.auth_logs (user_id, email, activity_type, metadata)
    VALUES (p_user_id, p_email, v_success_event, '{}'::jsonb);

    RETURN jsonb_build_object(
      'status', 'success',
      'lockedUntil', NULL,
      'failedAttempts', 0
    );
  END IF;

  INSERT INTO public.auth_logs (user_id, email, activity_type, metadata)
  VALUES (p_user_id, p_email, v_failure_event, '{}'::jsonb);

  v_failures := v_failures + 1;

  IF v_failures >= v_max_attempts THEN
    v_expires_at := now() + make_interval(mins => v_lockout_minutes);

    INSERT INTO public.auth_logs (user_id, email, activity_type, metadata)
    VALUES (
      p_user_id,
      p_email,
      v_lockout_event,
      jsonb_build_object(
        'expiresAt', v_expires_at,
        'durationMinutes', v_lockout_minutes
      )
    );

    RETURN jsonb_build_object(
      'status', 'locked',
      'lockedUntil', v_expires_at,
      'failedAttempts', v_failures
    );
  END IF;

  RETURN jsonb_build_object(
    'status', 'failed',
    'lockedUntil', NULL,
    'failedAttempts', v_failures
  );
END;
$function$;

ALTER FUNCTION public.record_auth_security_attempt(
  uuid, text, text, text, integer, integer
) OWNER TO postgres;

REVOKE ALL ON FUNCTION public.record_auth_security_attempt(
  uuid, text, text, text, integer, integer
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.record_auth_security_attempt(
  uuid, text, text, text, integer, integer
) TO service_role;

NOTIFY pgrst, 'reload schema';
