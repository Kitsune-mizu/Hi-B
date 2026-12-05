-- =========================================================
-- ATOMIC LEGACY ADDRESS MIRROR SYNCHRONIZATION
-- =========================================================
-- user_profile_entries remains the source of truth. The old address
-- columns on public.users are updated in the same transaction as the
-- address mutation. public.users.phone is deliberately not touched.

CREATE OR REPLACE FUNCTION private.sync_legacy_primary_address()
RETURNS boolean
LANGUAGE plpgsql
SET search_path = pg_catalog, public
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

REVOKE ALL ON FUNCTION private.sync_legacy_primary_address()
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.sync_legacy_primary_address()
  TO authenticated;

CREATE OR REPLACE FUNCTION public.save_profile_address(
  p_address_id uuid,
  p_entry_value text,
  p_label text,
  p_is_primary boolean
)
RETURNS uuid
LANGUAGE plpgsql
SET search_path = pg_catalog, public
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

CREATE OR REPLACE FUNCTION public.set_primary_profile_address(p_address_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SET search_path = pg_catalog, public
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

CREATE OR REPLACE FUNCTION public.delete_profile_address(p_address_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SET search_path = pg_catalog, public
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

NOTIFY pgrst, 'reload schema';
