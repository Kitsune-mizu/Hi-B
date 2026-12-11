SET local check_function_bodies = off;

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON SEQUENCES FROM "anon";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON SEQUENCES FROM "authenticated";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON SEQUENCES FROM "service_role";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT EXECUTE ON FUNCTIONS TO PUBLIC;

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON FUNCTIONS FROM "anon";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON FUNCTIONS FROM "authenticated";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON FUNCTIONS FROM "service_role";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON TABLES FROM "anon";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON TABLES FROM "authenticated";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON TABLES FROM "service_role";

REVOKE ALL ON FUNCTION "public"."delete_profile_address"(uuid) FROM "service_role";

REVOKE ALL ON FUNCTION "public"."save_profile_address"(uuid, text, text, boolean) FROM "service_role";

REVOKE ALL ON FUNCTION "public"."set_primary_profile_address"(uuid) FROM "service_role";

REVOKE ALL ON SCHEMA "public" FROM PUBLIC;


COMMENT ON SCHEMA "public" IS NULL;

DROP POLICY "notifications_owner_or_admin_delete" ON "public"."notifications";

DROP POLICY "notifications_owner_or_admin_insert" ON "public"."notifications";

DROP POLICY "notifications_owner_or_admin_update" ON "public"."notifications";

DROP POLICY "notifications_owner_read" ON "public"."notifications";

DROP POLICY "order_items_read_owner_or_admin" ON "public"."order_items";

DROP POLICY "orders_read_owner_or_admin" ON "public"."orders";

DROP POLICY "users_read_self_or_admin" ON "public"."users";

DROP POLICY "users_update_self" ON "public"."users";

CREATE OR REPLACE FUNCTION private.get_public_review_authors()
  RETURNS TABLE (
    id   uuid,
    name text
  )
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO 'pg_catalog', 'pg_temp'
  AS $function$
  select u.id, u.name
  from public.users as u
  where exists (
    select 1
    from public.reviews as r
    where r.user_id = u.id
      and r.is_anonymous = false
  );
$function$;

CREATE OR REPLACE FUNCTION private.sync_legacy_primary_address()
  RETURNS boolean
  LANGUAGE plpgsql
  SET search_path TO 'pg_catalog', 'public'
  AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_entry_value text;
  v_payload jsonb;
  v_address text;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED';
  END IF;

  SELECT entry_value
  INTO v_entry_value
  FROM public.user_profile_entries
  WHERE user_id = v_user_id
    AND entry_type = 'address'
    AND is_primary = true
  ORDER BY created_at ASC, id ASC
  LIMIT 1;

  IF v_entry_value IS NULL THEN
    UPDATE public.users
    SET
      address = NULL,
      country = NULL,
      province = NULL,
      city = NULL,
      district = NULL,
      subdistrict = NULL,
      street = NULL,
      postal_code = NULL
    WHERE id = v_user_id;

    RETURN FOUND;
  END IF;

  BEGIN
    v_payload := v_entry_value::jsonb;
    IF jsonb_typeof(v_payload) <> 'object' THEN
      v_payload := jsonb_build_object('street', v_entry_value);
    END IF;
  EXCEPTION WHEN OTHERS THEN
    v_payload := jsonb_build_object('street', v_entry_value);
  END;

  v_address := nullif(
    concat_ws(
      chr(10),
      nullif(trim(coalesce(v_payload ->> 'street', '')), ''),
      nullif(
        concat_ws(
          ', ',
          nullif(trim(coalesce(v_payload ->> 'subdistrict', '')), ''),
          nullif(trim(coalesce(v_payload ->> 'district', '')), '')
        ),
        ''
      ),
      nullif(
        concat_ws(
          ', ',
          nullif(trim(coalesce(v_payload ->> 'city', '')), ''),
          nullif(trim(coalesce(v_payload ->> 'province', '')), '')
        ),
        ''
      ),
      nullif(
        concat_ws(
          ' ',
          nullif(trim(coalesce(v_payload ->> 'postalCode', '')), ''),
          nullif(trim(coalesce(v_payload ->> 'country', '')), '')
        ),
        ''
      )
    ),
    ''
  );

  UPDATE public.users
  SET
    address = v_address,
    country = nullif(trim(coalesce(v_payload ->> 'country', '')), ''),
    province = nullif(trim(coalesce(v_payload ->> 'province', '')), ''),
    city = nullif(trim(coalesce(v_payload ->> 'city', '')), ''),
    district = nullif(trim(coalesce(v_payload ->> 'district', '')), ''),
    subdistrict = nullif(trim(coalesce(v_payload ->> 'subdistrict', '')), ''),
    street = nullif(trim(coalesce(v_payload ->> 'street', '')), ''),
    postal_code = nullif(trim(coalesce(v_payload ->> 'postalCode', '')), '')
  WHERE id = v_user_id;

  RETURN FOUND;
END;
$function$;

CREATE OR REPLACE FUNCTION public.create_order_from_cart (
  p_order_number     text,
  p_payment_method   text,
  p_shipping_method  text,
  p_carrier          text,
  p_shipping_address text,
  p_notes            text,
  p_idempotency_key  uuid
)
  RETURNS jsonb
  LANGUAGE sql
  SET search_path TO 'pg_catalog', 'pg_temp'
  AS $function$
  select private.create_order_from_cart_impl(
    p_order_number, p_payment_method, p_shipping_method, p_carrier,
    p_shipping_address, p_notes, p_idempotency_key
  );
$function$;

CREATE OR REPLACE FUNCTION public.delete_profile_address (
  p_address_id uuid
)
  RETURNS boolean
  LANGUAGE plpgsql
  SET search_path TO 'pg_catalog', 'public'
  AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_was_primary boolean;
  v_next_address_id uuid;
BEGIN
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;

  PERFORM pg_advisory_xact_lock(
    hashtextextended(v_user_id::text || ':profile-address', 0)
  );

  DELETE FROM public.user_profile_entries
  WHERE id = p_address_id
    AND user_id = v_user_id
    AND entry_type = 'address'
  RETURNING is_primary INTO v_was_primary;

  IF NOT FOUND THEN RAISE EXCEPTION 'ADDRESS_NOT_FOUND'; END IF;

  IF coalesce(v_was_primary, false) THEN
    SELECT id
    INTO v_next_address_id
    FROM public.user_profile_entries
    WHERE user_id = v_user_id
      AND entry_type = 'address'
    ORDER BY created_at ASC, id ASC
    LIMIT 1;

    IF v_next_address_id IS NOT NULL THEN
      UPDATE public.user_profile_entries
      SET is_primary = true, updated_at = now()
      WHERE id = v_next_address_id
        AND user_id = v_user_id
        AND entry_type = 'address';
    END IF;
  END IF;

  PERFORM private.sync_legacy_primary_address();
  RETURN true;
END;
$function$;

CREATE OR REPLACE FUNCTION public.record_auth_security_attempt (
  p_user_id         uuid,
  p_email           text,
  p_scope           text,
  p_outcome         text,
  p_max_attempts    integer,
  p_lockout_minutes integer
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'pg_catalog', 'public'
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

CREATE OR REPLACE FUNCTION public.release_auth_phone_change (
  p_user_id      uuid,
  p_phone_number text DEFAULT NULL::text
)
  RETURNS boolean
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'pg_catalog', 'private'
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

CREATE OR REPLACE FUNCTION public.request_order_cancellation (
  p_order_id uuid,
  p_reason   text
)
  RETURNS boolean
  LANGUAGE sql
  SET search_path TO 'pg_catalog', 'pg_temp'
  AS $function$
  select private.request_order_cancellation_impl(p_order_id, p_reason);
$function$;

CREATE OR REPLACE FUNCTION public.reserve_auth_phone_change (
  p_user_id      uuid,
  p_phone_number text,
  p_ttl_minutes  integer DEFAULT 65
)
  RETURNS boolean
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'pg_catalog', 'private'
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

CREATE OR REPLACE FUNCTION public.save_profile_address (
  p_address_id  uuid,
  p_entry_value text,
  p_label       text,
  p_is_primary  boolean
)
  RETURNS uuid
  LANGUAGE plpgsql
  SET search_path TO 'pg_catalog', 'public'
  AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_address_id uuid;
  v_make_primary boolean;
BEGIN
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  IF p_entry_value IS NULL OR length(p_entry_value) = 0 OR length(p_entry_value) > 4000 THEN
    RAISE EXCEPTION 'INVALID_ADDRESS_VALUE';
  END IF;
  IF p_label IS NOT NULL AND length(p_label) > 40 THEN
    RAISE EXCEPTION 'INVALID_ADDRESS_LABEL';
  END IF;

  PERFORM pg_advisory_xact_lock(
    hashtextextended(v_user_id::text || ':profile-address', 0)
  );

  IF p_address_id IS NULL THEN
    INSERT INTO public.user_profile_entries (
      user_id, entry_type, entry_value, label, is_primary
    )
    VALUES (v_user_id, 'address', p_entry_value, nullif(trim(p_label), ''), false)
    RETURNING id INTO v_address_id;
  ELSE
    UPDATE public.user_profile_entries
    SET
      entry_value = p_entry_value,
      label = nullif(trim(p_label), ''),
      is_primary = false,
      updated_at = now()
    WHERE id = p_address_id
      AND user_id = v_user_id
      AND entry_type = 'address'
    RETURNING id INTO v_address_id;

    IF v_address_id IS NULL THEN RAISE EXCEPTION 'ADDRESS_NOT_FOUND'; END IF;
  END IF;

  v_make_primary := coalesce(p_is_primary, false) OR NOT EXISTS (
    SELECT 1
    FROM public.user_profile_entries
    WHERE user_id = v_user_id
      AND entry_type = 'address'
      AND is_primary = true
      AND id <> v_address_id
  );

  IF v_make_primary THEN
    UPDATE public.user_profile_entries
    SET is_primary = false, updated_at = now()
    WHERE user_id = v_user_id
      AND entry_type = 'address'
      AND is_primary = true
      AND id <> v_address_id;

    UPDATE public.user_profile_entries
    SET is_primary = true, updated_at = now()
    WHERE id = v_address_id
      AND user_id = v_user_id
      AND entry_type = 'address';
  END IF;

  PERFORM private.sync_legacy_primary_address();
  RETURN v_address_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.set_primary_profile_address (
  p_address_id uuid
)
  RETURNS boolean
  LANGUAGE plpgsql
  SET search_path TO 'pg_catalog', 'public'
  AS $function$
DECLARE
  v_user_id uuid := auth.uid();
BEGIN
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;

  PERFORM pg_advisory_xact_lock(
    hashtextextended(v_user_id::text || ':profile-address', 0)
  );

  IF NOT EXISTS (
    SELECT 1
    FROM public.user_profile_entries
    WHERE id = p_address_id
      AND user_id = v_user_id
      AND entry_type = 'address'
  ) THEN RAISE EXCEPTION 'ADDRESS_NOT_FOUND'; END IF;

  UPDATE public.user_profile_entries
  SET is_primary = false, updated_at = now()
  WHERE user_id = v_user_id
    AND entry_type = 'address'
    AND is_primary = true
    AND id <> p_address_id;

  UPDATE public.user_profile_entries
  SET is_primary = true, updated_at = now()
  WHERE id = p_address_id
    AND user_id = v_user_id
    AND entry_type = 'address';

  PERFORM private.sync_legacy_primary_address();
  RETURN true;
END;
$function$;

CREATE POLICY "notifications_owner_or_admin_delete" ON "public"."notifications"
  FOR DELETE
  TO "authenticated"
  USING (((user_id = ( SELECT auth.uid() AS uid)) OR private.is_admin_safe()));

CREATE POLICY "notifications_owner_or_admin_insert" ON "public"."notifications"
  FOR INSERT
  TO "authenticated"
  WITH CHECK (((user_id = ( SELECT auth.uid() AS uid)) OR private.is_admin_safe()));

CREATE POLICY "notifications_owner_or_admin_update" ON "public"."notifications"
  FOR UPDATE
  TO "authenticated"
  USING (((user_id = ( SELECT auth.uid() AS uid)) OR private.is_admin_safe()))
  WITH CHECK (((user_id = ( SELECT auth.uid() AS uid)) OR private.is_admin_safe()));

CREATE POLICY "notifications_owner_read" ON "public"."notifications"
  FOR SELECT
  TO "authenticated"
  USING (((user_id = ( SELECT auth.uid() AS uid)) OR private.is_admin_safe()));

CREATE POLICY "order_items_read_owner_or_admin" ON "public"."order_items"
  FOR SELECT
  TO "authenticated"
  USING ((EXISTS ( SELECT 1
   FROM public.orders o
  WHERE ((o.id = order_items.order_id) AND ((o.user_id = ( SELECT auth.uid() AS uid)) OR private.is_admin_safe())))));

CREATE POLICY "orders_read_owner_or_admin" ON "public"."orders"
  FOR SELECT
  TO "authenticated"
  USING (((user_id = ( SELECT auth.uid() AS uid)) OR private.is_admin_safe()));

CREATE POLICY "users_read_self_or_admin" ON "public"."users"
  FOR SELECT
  TO "authenticated"
  USING (((id = ( SELECT auth.uid() AS uid)) OR private.is_admin_safe()));

CREATE POLICY "users_update_self" ON "public"."users"
  FOR UPDATE
  TO "authenticated"
  USING ((id = ( SELECT auth.uid() AS uid)))
  WITH CHECK ((id = ( SELECT auth.uid() AS uid)));

REVOKE ALL ON SCHEMA "public" FROM "pg_database_owner";

REVOKE ALL ON SCHEMA "public" FROM "postgres";

GRANT CREATE, USAGE ON SCHEMA "public" TO "postgres";
