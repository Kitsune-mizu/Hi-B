-- Read-only catalog inventory for an authorized staging operator.
-- Run as a role with catalog visibility. No application rows or function bodies
-- are selected. Save output only in the approved staging evidence store.
begin transaction isolation level repeatable read read only;

-- Confirm server, executing role, and transaction mode.
select current_setting('server_version') as server_version,
       current_user as executing_role,
       current_setting('transaction_isolation') as transaction_isolation,
       current_setting('transaction_read_only') as transaction_read_only;

-- Required extension presence and versions.
select e.extname, e.extversion, n.nspname as extension_schema
from pg_catalog.pg_extension e
join pg_catalog.pg_namespace n on n.oid = e.extnamespace
where e.extname in ('uuid-ossp', 'pgcrypto', 'pg_cron')
order by e.extname;

-- Non-system schemas, owners, and explicit ACLs.
select n.nspname as schema_name, r.rolname as owner, n.nspacl
from pg_catalog.pg_namespace n
join pg_catalog.pg_roles r on r.oid = n.nspowner
where n.nspname !~ '^pg_' and n.nspname <> 'information_schema'
order by n.nspname;

-- Application relation inventory and RLS state.
select n.nspname as schema_name, c.relname as relation_name,
       c.relkind, owner.rolname as owner, c.relrowsecurity,
       c.relforcerowsecurity, c.relacl
from pg_catalog.pg_class c
join pg_catalog.pg_namespace n on n.oid = c.relnamespace
join pg_catalog.pg_roles owner on owner.oid = c.relowner
where n.nspname in ('public', 'private', 'private_admin')
  and c.relkind in ('r', 'p', 'v', 'm', 'f')
order by n.nspname, c.relname;

-- Full non-system relation-column inventory; metadata only.
select n.nspname as schema_name, c.relname as relation_name, c.relkind,
       a.attnum as ordinal_position, a.attname as column_name,
       pg_catalog.format_type(a.atttypid, a.atttypmod) as data_type,
       a.attnotnull as not_null, a.attacl as explicit_column_acl
from pg_catalog.pg_attribute a
join pg_catalog.pg_class c on c.oid = a.attrelid
join pg_catalog.pg_namespace n on n.oid = c.relnamespace
where a.attnum > 0
  and not a.attisdropped
  and c.relkind in ('r', 'p', 'v', 'm', 'f')
  and n.nspname !~ '^pg_'
  and n.nspname <> 'information_schema'
order by n.nspname, c.relname, a.attnum;

-- Effective schema access for standard Supabase application roles.
select role_name.rolname as role_name, n.nspname as schema_name,
       pg_catalog.has_schema_privilege(role_name.oid, n.oid, 'USAGE') as can_use,
       pg_catalog.has_schema_privilege(role_name.oid, n.oid, 'CREATE') as can_create
from pg_catalog.pg_roles role_name
cross join pg_catalog.pg_namespace n
where role_name.rolname in ('anon', 'authenticated', 'service_role')
  and n.nspname in ('public', 'private', 'private_admin', 'auth')
order by role_name.rolname, n.nspname;

-- Constraints and indexes for checkout-related relations.
select n.nspname as schema_name, c.relname as relation_name,
       con.conname as object_name, con.contype as object_type,
       pg_catalog.pg_get_constraintdef(con.oid, true) as definition
from pg_catalog.pg_constraint con
join pg_catalog.pg_class c on c.oid = con.conrelid
join pg_catalog.pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname in ('users', 'products', 'orders', 'order_items', 'cart')
order by c.relname, con.conname;

select n.nspname as schema_name, t.relname as relation_name,
       i.relname as index_name, pg_catalog.pg_get_indexdef(i.oid) as definition
from pg_catalog.pg_index x
join pg_catalog.pg_class t on t.oid = x.indrelid
join pg_catalog.pg_class i on i.oid = x.indexrelid
join pg_catalog.pg_namespace n on n.oid = t.relnamespace
where n.nspname = 'public'
  and t.relname in ('users', 'products', 'orders', 'order_items', 'cart')
order by t.relname, i.relname;

-- All policies on the requested tables, including expressions and role targets.
select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_catalog.pg_policies
where (schemaname = 'public'
       and tablename in ('orders', 'order_items', 'users', 'cart'))
   or (schemaname = 'auth' and tablename = 'users')
order by schemaname, tablename, policyname;

-- Relevant functions: metadata only; do not select prosrc or function definitions.
select n.nspname as schema_name, p.oid::regprocedure as signature,
       owner.rolname as owner, owner.rolsuper, owner.rolbypassrls,
       p.prosecdef as security_definer, p.proconfig as function_settings,
       p.provolatile as volatility, p.proacl as explicit_acl
from pg_catalog.pg_proc p
join pg_catalog.pg_namespace n on n.oid = p.pronamespace
join pg_catalog.pg_roles owner on owner.oid = p.proowner
where (n.nspname = 'public'
       and p.proname in ('create_order_from_cart', 'request_order_cancellation'))
   or (n.nspname = 'private'
       and p.proname in (
         'handle_new_user', 'is_admin_safe', 'validate_price', 'validate_stock',
         'provision_user', 'serialize_cart_user_writes',
         'restore_order_stock_on_cancellation'
       ))
order by n.nspname, p.proname, p.oid::regprocedure::text;

-- Expanded function ACLs, including PostgreSQL's default ACL when proacl is NULL.
select p.oid::regprocedure as signature,
       case when a.grantee = 0 then 'PUBLIC' else grantee.rolname end as grantee,
       a.privilege_type, a.is_grantable
from pg_catalog.pg_proc p
join pg_catalog.pg_namespace n on n.oid = p.pronamespace
cross join lateral pg_catalog.aclexplode(
  coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))
) as a
left join pg_catalog.pg_roles grantee on grantee.oid = a.grantee
where (n.nspname = 'public'
       and p.proname in ('create_order_from_cart', 'request_order_cancellation'))
   or (n.nspname = 'private'
       and p.proname in (
         'handle_new_user', 'is_admin_safe', 'validate_price', 'validate_stock',
         'provision_user', 'serialize_cart_user_writes',
         'restore_order_stock_on_cancellation'
       ))
order by p.oid::regprocedure::text, grantee, a.privilege_type;

-- Effective RPC execution privileges for standard Supabase application roles.
select role_name.rolname as role_name, p.oid::regprocedure as signature,
       pg_catalog.has_function_privilege(role_name.oid, p.oid, 'EXECUTE') as can_execute
from pg_catalog.pg_roles role_name
cross join pg_catalog.pg_proc p
join pg_catalog.pg_namespace n on n.oid = p.pronamespace
where role_name.rolname in ('anon', 'authenticated', 'service_role')
  and ((n.nspname = 'public'
        and p.proname in ('create_order_from_cart', 'request_order_cancellation'))
       or (n.nspname = 'private'
           and p.proname in (
             'handle_new_user', 'provision_user',
             'serialize_cart_user_writes', 'restore_order_stock_on_cancellation'
           )))
order by role_name.rolname, p.oid::regprocedure::text;

-- Effective table privileges for relevant application roles.
select role_name.rolname as role_name,
       n.nspname as schema_name, c.relname as relation_name,
       pg_catalog.has_table_privilege(role_name.oid, c.oid, 'SELECT') as can_select,
       pg_catalog.has_table_privilege(role_name.oid, c.oid, 'INSERT') as can_insert,
       pg_catalog.has_table_privilege(role_name.oid, c.oid, 'UPDATE') as can_update,
       pg_catalog.has_table_privilege(role_name.oid, c.oid, 'DELETE') as can_delete,
       pg_catalog.has_table_privilege(role_name.oid, c.oid, 'TRUNCATE') as can_truncate,
       pg_catalog.has_table_privilege(role_name.oid, c.oid, 'REFERENCES') as can_reference,
       pg_catalog.has_table_privilege(role_name.oid, c.oid, 'TRIGGER') as can_trigger
from pg_catalog.pg_roles role_name
cross join pg_catalog.pg_class c
join pg_catalog.pg_namespace n on n.oid = c.relnamespace
where role_name.rolname in ('anon', 'authenticated', 'service_role')
  and ((n.nspname = 'public'
        and c.relname in ('users', 'orders', 'order_items', 'cart'))
       or (n.nspname = 'auth' and c.relname = 'users'))
order by role_name.rolname, n.nspname, c.relname;

-- Effective column privileges for relevant tables and standard Supabase roles.
select role_name.rolname as role_name, n.nspname as schema_name,
       c.relname as relation_name, a.attname as column_name,
       privilege_check.privilege_type,
       pg_catalog.has_column_privilege(
         role_name.oid, c.oid, a.attname::text,
         privilege_check.privilege_type
       ) as has_privilege
from pg_catalog.pg_roles role_name
cross join pg_catalog.pg_class c
join pg_catalog.pg_namespace n on n.oid = c.relnamespace
join pg_catalog.pg_attribute a on a.attrelid = c.oid
cross join (values ('SELECT'), ('INSERT'), ('UPDATE'), ('REFERENCES'))
  as privilege_check(privilege_type)
where role_name.rolname in ('anon', 'authenticated', 'service_role')
  and a.attnum > 0
  and not a.attisdropped
  and c.relkind in ('r', 'p', 'v', 'f')
  and ((n.nspname = 'public'
        and c.relname in ('users', 'orders', 'order_items', 'cart'))
       or (n.nspname = 'auth' and c.relname = 'users'))
order by role_name.rolname, n.nspname, c.relname, a.attnum,
         privilege_check.privilege_type;

-- Membership output reveals security topology; retain only as authorized staging
-- audit evidence. This reads role metadata, never credential hashes or user rows.
-- JSON field lookup returns NULL on PostgreSQL 15, where these option columns do
-- not exist, and exposes the boolean values on PostgreSQL 16 and later.
select granted_role.rolname as granted_role,
       granted_role.rolsuper as granted_role_superuser,
       granted_role.rolbypassrls as granted_role_bypassrls,
       member_role.rolname as member_role,
       member_role.rolsuper as member_superuser,
       member_role.rolbypassrls as member_bypassrls,
       grantor.rolname as grantor, membership.admin_option,
       (pg_catalog.to_jsonb(membership) ->> 'inherit_option')::boolean
         as inherit_option,
       (pg_catalog.to_jsonb(membership) ->> 'set_option')::boolean
         as set_option
from pg_catalog.pg_auth_members membership
join pg_catalog.pg_roles granted_role on granted_role.oid = membership.roleid
join pg_catalog.pg_roles member_role on member_role.oid = membership.member
join pg_catalog.pg_roles grantor on grantor.oid = membership.grantor
order by granted_role.rolname, member_role.rolname;

-- Trigger bindings and enablement; no trigger/function source text.
select n.nspname as schema_name, c.relname as relation_name, t.tgname,
       t.tgenabled, p.oid::regprocedure as trigger_function,
       owner.rolname as function_owner, p.prosecdef, p.proconfig
from pg_catalog.pg_trigger t
join pg_catalog.pg_class c on c.oid = t.tgrelid
join pg_catalog.pg_namespace n on n.oid = c.relnamespace
join pg_catalog.pg_proc p on p.oid = t.tgfoid
join pg_catalog.pg_roles owner on owner.oid = p.proowner
where not t.tgisinternal
  and ((n.nspname = 'auth' and c.relname = 'users')
       or (n.nspname = 'public'
           and c.relname in ('users', 'orders', 'order_items', 'cart')))
order by n.nspname, c.relname, t.tgname;

-- Sequence owners, explicit ACLs, and effective privileges for standard roles.
select role_name.rolname as role_name, n.nspname as schema_name,
       seq.relname as sequence_name, owner.rolname as owner,
       seq.relacl as explicit_acl,
       pg_catalog.has_sequence_privilege(
         role_name.oid, seq.oid, 'USAGE'
       ) as can_use,
       pg_catalog.has_sequence_privilege(
         role_name.oid, seq.oid, 'SELECT'
       ) as can_select,
       pg_catalog.has_sequence_privilege(
         role_name.oid, seq.oid, 'UPDATE'
       ) as can_update
from pg_catalog.pg_roles role_name
cross join pg_catalog.pg_class seq
join pg_catalog.pg_namespace n on n.oid = seq.relnamespace
join pg_catalog.pg_roles owner on owner.oid = seq.relowner
where role_name.rolname in ('anon', 'authenticated', 'service_role')
  and seq.relkind = 'S'
  and n.nspname !~ '^pg_'
  and n.nspname <> 'information_schema'
order by role_name.rolname, n.nspname, seq.relname;

-- Database-recorded dependency edges for every checkout RPC overload.
select p.oid::regprocedure as checkout_signature,
       'object depends on checkout function' as dependency_direction,
       pg_catalog.pg_describe_object(d.classid, d.objid, d.objsubid) as related_object,
       d.deptype
from pg_catalog.pg_depend d
join pg_catalog.pg_proc p
  on d.refclassid = 'pg_catalog.pg_proc'::regclass and d.refobjid = p.oid
join pg_catalog.pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname = 'create_order_from_cart'
union all
select p.oid::regprocedure,
       'checkout function depends on object',
       pg_catalog.pg_describe_object(d.refclassid, d.refobjid, d.refobjsubid),
       d.deptype
from pg_catalog.pg_depend d
join pg_catalog.pg_proc p
  on d.classid = 'pg_catalog.pg_proc'::regclass and d.objid = p.oid
join pg_catalog.pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname = 'create_order_from_cart'
order by 1, 2, 3;

-- Discover likely migration-ledger relations without reading their rows.
select n.nspname as schema_name, c.relname as relation_name, c.relkind
from pg_catalog.pg_class c
join pg_catalog.pg_namespace n on n.oid = c.relnamespace
where c.relkind in ('r', 'p', 'v', 'm')
  and (c.relname ~* '(migration|schema_version|version)'
       or n.nspname ~* 'migration')
order by n.nspname, c.relname;

commit;
