# Migration 16 Final Hardening Plan

## Scope and guardrails

Implement only the checkout/RLS hardening in the `script/sql/` lineage and the
application call sites that depend on it. Keep current checkout price, tax, shipping,
discount, and cancellation business rules. Do not alter `script/sql2/`, signup/admin
provisioning, active databases, dependencies, or deployment state. Do not run migration
16 until explicit approval and staging verification.

## Priority plan

| Priority | Files / database objects | Planned change | Dependency | Main risk | Regression/staging test |
|---|---|---|---|---|---|
| P0 – Readiness gate | `script/sql/16_atomic_order_checkout.sql`; database roles, functions, policies and migration history | Abort before DDL if required schema/helper objects/columns are missing, unknown order policies exist, a function owner is untrusted, or the legacy six-argument checkout RPC remains. Wrap DDL in an explicit transaction. Do not speculate about owners or auto-drop unknown objects. | Confirm target lineage and full migration history; migration runner must support whole-file transactional execution. | Supabase project state and the actual runner are not available in this repository; an existing legacy RPC or custom policy will block migration pending operator review. | Empty/existing disposable schema; intentional preflight failures; forced mid-migration failure with full rollback and retry. |
| P1 – Atomic/idempotent checkout | `script/sql/16_atomic_order_checkout.sql`, `app/actions/orders.ts`, `components/checkout/checkout-form.tsx`, `lib/database-types.ts` | Add a user-scoped UUID idempotency key and unique index. Serialize checkout under the user row lock. Return the existing order on replay and mark whether the RPC created it. Persist a client retry key per user/cart snapshot; suppress repeat notifications/email on replay. | P0 schema and RPC deployed before dependent application code; legacy overload explicitly retired if found. | Storage restrictions may prevent a safe retry key; retry side effects are not an outbox. | Concurrent checkout, retry after commit, new key after cart change, no duplicate order/stock deduction or replay notifications. |
| P1 – Cart consistency | `script/sql/16_atomic_order_checkout.sql`, `app/actions/cart.ts` | Serialize authenticated cart writes with checkout using a statement trigger on the same user-row lock. Snapshot cart IDs into the transaction and delete only those rows. Surface a conflict if a delayed update discovers its row was consumed. | P1 checkout lock protocol. All cart write call sites must be authenticated and covered by the trigger. | Privileged external writers may bypass authenticated `auth.uid()` serialization and must be inventoried on staging. | Concurrent insert/update/remove/clear with checkout; verify no unprocessed/new row is deleted and no false-success update is reported. |
| P1 – Cancellation stock restoration | `script/sql/16_atomic_order_checkout.sql`; existing admin order status route remains compatible | Mark stock deduction on new orders. A definer trigger restores stock once only during `canceled_request` → `cancelled`, and sets its restoration marker in the same transaction. Do not infer deduction for legacy orders. | Verified product/order-item schema, trusted definer owner and admin update permissions. | Legacy orders do not have proof of stock deduction; missing/deleted products cannot be restored. | Approve/repeat cancellation, reject request, cancel marked/unmarked legacy orders, rollback stock update failure. |
| P2 – RLS and RPC permissions | `script/sql/16_atomic_order_checkout.sql`; orders/order_items policies, grants, RPCs | Replace known legacy policies with customer-own SELECT and admin/service-role policies; restrictive authenticated write policies deny customer direct writes. Abort for unknown policies. Restrict checkout/cancel RPC execution to authenticated callers. Use safe search paths and qualified object references; do not change owners. | P0 policy inventory and owner/grant checks. | Custom policy names or different function owners/grants stop the migration; SQL repository may differ from active DB. | RPC grants as anon/customer/admin/service role; cross-customer SELECT; customer direct INSERT/UPDATE/DELETE; admin workflow. |
| P2 – Historical invoice integrity | `app/api/orders/[id]/invoice/route.ts` | Use stored order breakdown for new orders. For legacy orders show recorded order-item prices and `orders.total_price` only; do not reconstruct tax/shipping. Preserve HTML escaping and owner authorization. | Existing invoice route and persisted order totals. | Legacy item names can reflect current catalog names because historical name snapshots are not stored; financial total remains stored. | New and old invoices; verify output totals and escaped fields; open/print behavior in staging. |
| P3 – Documentation and regression evidence | `script/sql/README.md`, `tests/order-checkout-regressions.test.ts`, this report | Document that migration 16 only supports `script/sql/`, runner uncertainty, prerequisites, legacy RPC gate, and staging/rollback requirements. Add source-level regression contracts while explicitly distinguishing them from real DB tests. | Implementation above. | Static tests cannot validate locking, role claims, owner privileges, or transaction rollback. | Run focused tests, diff check, then complete required staging matrix before readiness approval. |

## Database object changes expected

- `public.orders`: nullable `checkout_idempotency_key`, `stock_deducted_at`,
  `stock_restored_at`, and persisted subtotal/tax/shipping fields; partial unique index
  on `(user_id, checkout_idempotency_key)`; existing order constraints remain.
- `private.serialize_cart_user_writes()`: trigger function and statement trigger on
  `public.cart`; no direct execute grants.
- `public.create_order_from_cart(..., uuid)`: authenticated-only checkout RPC; order,
  order items, stock changes, and processed cart-row deletion execute in one transaction.
- `public.request_order_cancellation(uuid, text)`: authenticated-only owner/status
  checked cancellation request RPC.
- `private.restore_order_stock_on_cancellation()`: trigger function on
  `public.orders`; executes stock restoration only for the approved transition and only
  when the migration's deduction marker exists.
- `orders` and `order_items` RLS policies and table grants: replace known legacy names,
  keep customer own-order reads, admin management, and service-role access; abort on
  unknown policy names.
- No trigger/signup changes and no mutation of existing admin roles are in scope.

## Compatibility, data protection, and deployment

- Apply only to a database whose migration history confirms the `script/sql/` lineage
  and required schema. `script/sql2/` is separate and unsupported by this migration.
- Preflight intentionally stops if an existing six-argument checkout RPC is present;
  inspect its dependencies and retire it deliberately. Do not leave an old application
  version calling it after the new RPC is deployed.
- Existing orders keep their stored totals and remain unmarked for stock restoration.
  Existing order items, cart contents, user roles, and invoice records are not rewritten.
- Back up staging data, execute the entire file using the verified transactional runner,
  verify rollback with a deliberate failure, then verify all policies/grants/triggers
  before deploying application code.
- If an error occurs before commit, confirm complete rollback before retrying. If a
  post-commit issue occurs, stop application rollout and prefer a reviewed forward
  recovery. Do not apply a destructive down migration without reviewing live order and
  idempotency/restoration data.

## Test evidence and remaining validation

Repository tests cover source contracts, not actual PostgreSQL behavior. Required
staging coverage includes concurrent checkout and cart mutation, idempotent retry,
stock restoration/double cancellation, RPC role permissions, customer/admin RLS,
forced migration failure/recovery, and old/new invoice rendering. Validate actual
function owner `BYPASSRLS` and required DDL/table privileges, JWT behavior, trigger
effects, and runner transaction semantics on a disposable database. Do not claim
production readiness until those checks pass.
