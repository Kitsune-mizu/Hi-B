-- Sync admin RLS policies from consolidated script/database/03_rls_grants.sql

grant select on public.auth_logs, public.verification_logs, public.admin_audit_log, public.audit_logs to authenticated;

drop policy if exists "admin_all_users" on public.users;
create policy "admin_all_users"
on public.users for all
to authenticated
using (private.is_admin_safe())
with check (private.is_admin_safe());

drop policy if exists "auth_logs_admin_read" on public.auth_logs;
create policy "auth_logs_admin_read"
on public.auth_logs for select
to authenticated
using (private.is_admin_safe());

drop policy if exists "verification_logs_admin_read" on public.verification_logs;
create policy "verification_logs_admin_read"
on public.verification_logs for select
to authenticated
using (private.is_admin_safe());

drop policy if exists "admin_audit_log_admin_read" on public.admin_audit_log;
create policy "admin_audit_log_admin_read"
on public.admin_audit_log for select
to authenticated
using (private.is_admin_safe());

drop policy if exists "audit_logs_admin_read" on public.audit_logs;
create policy "audit_logs_admin_read"
on public.audit_logs for select
to authenticated
using (private.is_admin_safe());