-- Cover the revoked_by foreign key for efficient user deletion checks.
create index if not exists admin_session_revocations_revoked_by_idx
  on public.admin_session_revocations (revoked_by);
