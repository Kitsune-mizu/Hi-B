-- Remove only indexes verified as redundant against the existing retained indexes.
-- No table data is changed.

-- Same partial predicate and key columns as idx_notifications_unread;
-- idx_notifications_unread remains and has recorded production scans.
DROP INDEX IF EXISTS public.notifications_user_unread_idx;

-- The retained DESC B-tree indexes can also be scanned in ASC order.
DROP INDEX IF EXISTS public.idx_auth_logs_created;
DROP INDEX IF EXISTS public.idx_admin_audit_created;