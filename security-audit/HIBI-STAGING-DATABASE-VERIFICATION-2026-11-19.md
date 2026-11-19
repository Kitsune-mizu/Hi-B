# Hikari Bouken — Staging Database Verification

**Decision: NOT READY FOR STAGING TEST.**

## Scope and evidence

This is a repository-only verification. No official staging database connection or
read-only database tool is available in this session. No credentials were accessed,
no database query was run, and no database or application SQL migration was executed.
The preceding audit report and the checked-in candidate migration were reviewed.

The only new files for this task are this report and the read-only catalog query
package [HIBI-STAGING-READONLY-CATALOG-CHECK-2026-11-19.sql](./HIBI-STAGING-READONLY-CATALOG-CHECK-2026-11-19.sql).
The query package is an audit deliverable; it does not alter migration/source SQL.
All facts about the active staging database remain **Needs Validation**.

## Verification results

| Required item | Repository evidence | Staging verification |
|---|---|---|
| SQL lineage (`script/sql/` or `script/sql2/`) | Migration 16 and `script/sql/README.md` explicitly support `script/sql/` only. SQL2 is a separate 01–07 lineage. Some schema fingerprints converge: SQL2 has fields in core schema that are introduced later in SQL. | **Needs Validation.** Catalog columns alone cannot prove lineage. Require the actual migration ledger plus deployment records/source checksum. |
| Applied migration history and schema | Repo documents setup files and forward migrations but has no configured migration runner or repository ledger. | **Needs Validation.** Package inventories relevant public/auth relations and likely migration-ledger table names, not ledger rows or application data. |
| Function owner, `SECURITY DEFINER`, `search_path`, grants | Migration 16 checks that selected function owners have `SUPERUSER` or `BYPASSRLS`; its new RPC functions set a hardened search path and alter grants. Existing helpers and provisioning functions need live inspection. | **Needs Validation.** Query package reports relevant function metadata, ACLs, effective RPC execution, and table privileges without returning function bodies. |
| RLS policies on orders, order_items, users, cart | The candidate replaces order/order-item policies and preflights unknown names on those two tables. It does not certify active policy expressions or the user/cart policies. | **Needs Validation.** Query package enumerates policy names, roles, commands, `USING`, and `WITH CHECK`, and RLS flags. |
| Six-argument checkout RPC and dependencies | Migration 16 aborts if `public.create_order_from_cart(text,text,text,text,text,text)` exists. The current app caller uses the seven-argument form; external clients/old app versions are not knowable from repository source. | **Needs Validation.** Query package inventories all overloads, ACLs, owners, and database dependency edges. It cannot detect external callers or all dynamic SQL/PostgREST use. |
| Signup trigger and admin provisioning | Both checked-in SQL lineages define `private.handle_new_user()` and `on_auth_user_created`; signup role hardening is repository source evidence only. Trusted admin provisioning is implemented by `private.provision_user()`. SQL2 admin setup also contains test-role seeding. | **Needs Validation.** Inspect the active `auth.users` trigger binding, function owner/definer/search path/ACL, schema ACLs, and trusted provisioning grants. Do not run seed scripts against shared staging. |
| Extensions and prerequisite functions | Migration 16 requires core relations, `auth.uid()`, `private.is_admin_safe()`, `private.validate_price(numeric)`, and `private.validate_stock(integer)`. Repository baselines declare `uuid-ossp`, `pgcrypto`, and `pg_cron`. | **Needs Validation.** Package reports extension versions and relevant function signatures. |
| Migration runner / transaction behavior | Candidate migration contains `BEGIN`/`COMMIT`; README explicitly says the repository does not configure a runner and requires runner-specific atomicity testing. | **Needs Validation.** A read-only catalog query cannot verify runner semantics. Identify the exact staging runner/version and test failure rollback on a disposable clone before scheduling migration. |
| Migration role security | Signup role handling is separate from checkout migration 16; the repository states existing role rows should not be mass-updated and provisioning must remain trusted. | **Needs Validation.** No staging role-security migration was run or validated. Prepare a lineage-specific forward migration only after lineage/history is established; do not change existing admin roles. |

## Compatibility assessment

Migration 16 cannot yet be considered compatible with this staging database:

1. The target lineage and applied versions are unproven. The migration is documented as
   `script/sql/` only and must not be applied to SQL2 or a mixed/unknown state.
2. Its static preflight is not a substitute for catalog review. It checks selected
   prerequisites, a set of known order/order-item policy names, and owners of selected
   security-definer functions; it does not prove active definitions, effective grants,
   all policies on users/cart, full function dependencies, or transaction-runner behavior.
3. If the six-argument RPC remains, the migration deliberately aborts. Before any
   retirement, enumerate database dependencies and external callers, verify old app
   instances, and coordinate a checkout maintenance/version window. The package does
   not reveal function source or customer data.
4. The separate signup hardening must not be folded into migration 16 without a
   reviewed plan. It must preserve existing admin rows, force newly created profiles
   to `customer`, and retain admin provisioning only through the trusted service path.
5. Catalog dependencies cannot expose clients outside PostgreSQL (including deployed
   app versions or external PostgREST callers), and a transaction read-only inventory
   cannot prove the runner's all-or-nothing behavior.

## Operator evidence checklist

An authorized staging operator should run the supplied SQL package with a read-only
role and retain the output in the approved evidence store. Do not include credentials,
`auth.users` rows, customer/order/cart row data, secrets, or function source bodies.
Collect and review:

- [ ] Staging project/environment identity through approved deployment metadata; do
  not put access tokens or connection strings in the evidence.
- [ ] Migration lineage, exact applied versions, and SQL file checksums from the
  migration ledger/deployment records. A column fingerprint alone is insufficient.
- [ ] Complete relevant relation/column/constraint/index and RLS policy output.
- [ ] Relevant function signatures, owner role attributes, `SECURITY DEFINER`,
  `search_path` (`proconfig`), explicit ACLs, effective execution/table privileges,
  and auth/order/cart trigger bindings and enablement.
- [ ] Six- and seven-argument checkout overloads, database dependency edges, and
  separately sourced external/deployed caller inventory.
- [ ] Required extension versions and prerequisite helper function signatures.
- [ ] Migration runner name/version, invocation mode, and evidence whether a script
  containing explicit transaction statements is submitted as one transaction.
- [ ] On a disposable staging clone only, after separate approval, a forced-failure
  rollback test using the exact runner, then a clean retry. Do not use the target
  shared staging database for destructive failure injection.
- [ ] Existing admin-role preservation and trusted provisioning path evidence,
  collected without exporting user records.

If the catalog package cannot see a required object due to role visibility, record the
gap as **Needs Validation** and have an authorized database operator retrieve only that
catalog evidence. Do not infer absence from an incomplete result.

## Risks and next steps

- **High operational risk:** applying migration 16 to an unidentified lineage can fail
  or leave the application/database versions incompatible.
- **High compatibility risk:** an existing six-argument RPC or old application
  instances may still serve checkout; repository search cannot prove otherwise.
- **Security risk:** stale/custom RLS policies, function grants, owners, or trigger
  bindings may differ from repository baselines.
- **Recovery risk:** the candidate's transaction statements do not prove the actual
  runner's rollback behavior.
- **Role risk:** active signup trigger state is unknown; do not mass-update roles or
  execute SQL2 test-account seeding in shared staging.

Next steps: obtain the authorized catalog evidence; establish the staging lineage and
ledger; have the database owner review the inventory and external callers; then test
migration and rollback behavior on a disposable clone using the exact runner. Only
after those gates pass should a separately approved staging test be scheduled.

No migration, database write, deployment, source/SQL modification, commit, or push was
performed for this verification.
