-- Keep the installed legacy address mirror function identical to the rebuild baseline.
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
