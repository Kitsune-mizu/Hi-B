-- Harden EXECUTE privileges for internal and trigger-only functions.
-- Keep private.is_admin_safe() available to RLS evaluation roles.

begin;

-- Preserve the helper used by authenticated RLS policies.
revoke all on function private.is_admin_safe() from public, anon;
grant execute on function private.is_admin_safe() to authenticated, service_role;

-- Revoke direct API-role execution only for functions that exist.
-- This supports installations with different migration histories.
do $harden$
declare
  v_signature text;
  v_function regprocedure;
begin
  foreach v_signature in array array[
    'private.validate_email(text)',
    'private.validate_phone(text)',
    'private.validate_slug(text)',
    'private.validate_price(numeric)',
    'private.validate_stock(integer)',
    'private.validate_rating(integer)',
    'private.guard_user_role()',
    'private.set_updated_at()',
    'private.write_saved_payment_methods_view()',
    'private.validate_product_data()',
    'private.validate_user_data()',
    'private.validate_order_data()',
    'private.validate_review_data()',
    'private.notify_review_on_order_delivered()',
    'private.is_admin()',
    'private.can_access_admin()',
    'private.validate_role_assignment(uuid,text)',
    'private.assign_user_role(uuid,text,text)',
    'private.promote_to_admin(uuid,text)',
    'private.demote_from_admin(uuid,text)',
    'private.log_admin_action(text,uuid,text,uuid,jsonb,jsonb)',
    'private.log_verification_activity(uuid,text,text,text,text)',
    'private.handle_new_user()',
    'private.handle_updated_at()',
    'private.get_admin_users()',
    'private.get_user_permissions(uuid)',
    'private.search_products(text,text,text,numeric,numeric,boolean,integer,integer)'
  ]
  loop
    v_function := to_regprocedure(v_signature);

    if v_function is not null then
      execute format(
        'revoke all on function %s from public, anon, authenticated, service_role',
        v_function
      );
    end if;
  end loop;
end;
$harden$;

-- Cron cleanup functions are intentionally excluded.
-- Their privileges remain managed by 06_cron_automation.sql.

commit;
