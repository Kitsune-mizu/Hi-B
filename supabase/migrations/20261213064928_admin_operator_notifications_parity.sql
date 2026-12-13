-- Give linked administrators and non-linked operators the same
-- operational notification access, backfill existing admin history, and
-- synchronize that history when an account becomes an administrator.
--
-- Customer notifications remain owner-scoped. Operational admin notifications
-- are copied with read_status=false so each administrator gets an unread copy.

begin;

-- Serialize role changes while the initial backfill and trigger are installed.
lock table public.users in share row exclusive mode;

-- Reuse only operational notifications belonging to an existing administrator.
-- The DISTINCT ON keys implement the requested second-level deduplication.
with source_notifications as (
  select distinct on (
    n.type,
    n.message,
    n.link,
    date_trunc('second', n.created_at)
  )
    n.title,
    n.message,
    n.link,
    n.category,
    n.priority,
    n.type,
    n.metadata,
    n.created_at
  from public.notifications as n
  join public.users as source_admin
    on source_admin.id = n.user_id
   and source_admin.role = 'admin'
  where coalesce(n.link, '') like '/admin/%'
     or n.type in ('new_order', 'low_stock', 'product_update', 'order_cancelled')
  order by
    n.type,
    n.message,
    n.link,
    date_trunc('second', n.created_at),
    n.created_at,
    n.id
)
insert into public.notifications (
  user_id,
  title,
  message,
  link,
  category,
  priority,
  type,
  metadata,
  read_status,
  read_at,
  created_at
)
select
  target_admin.id,
  source.title,
  source.message,
  source.link,
  source.category,
  source.priority,
  source.type,
  source.metadata,
  false,
  null,
  source.created_at
from public.users as target_admin
cross join source_notifications as source
where target_admin.role = 'admin'
  and not exists (
    select 1
    from public.notifications as existing
    where existing.user_id = target_admin.id
      and existing.type is not distinct from source.type
      and existing.message = source.message
      and existing.link is not distinct from source.link
      and date_trunc('second', existing.created_at) =
          date_trunc('second', source.created_at)
  );

-- Keep customer ownership rules, while allowing both admin modes to manage
-- operational notifications just as linked admins previously could.
drop policy if exists "notifications_owner_read" on public.notifications;
create policy "notifications_owner_read"
on public.notifications
for select
to authenticated
using (
  user_id = (select auth.uid())
  or (select private.is_admin_or_operator_safe())
);

drop policy if exists "notifications_owner_or_admin_insert" on public.notifications;
create policy "notifications_owner_or_admin_insert"
on public.notifications
for insert
to authenticated
with check (
  user_id = (select auth.uid())
  or (select private.is_admin_or_operator_safe())
);

drop policy if exists "notifications_owner_or_admin_update" on public.notifications;
create policy "notifications_owner_or_admin_update"
on public.notifications
for update
to authenticated
using (
  user_id = (select auth.uid())
  or (select private.is_admin_or_operator_safe())
)
with check (
  user_id = (select auth.uid())
  or (select private.is_admin_or_operator_safe())
);

drop policy if exists "notifications_owner_or_admin_delete" on public.notifications;
create policy "notifications_owner_or_admin_delete"
on public.notifications
for delete
to authenticated
using (
  user_id = (select auth.uid())
  or (select private.is_admin_or_operator_safe())
);

-- A trusted trigger copies the current operational notification history to
-- newly provisioned administrators and accounts promoted to administrator.
create or replace function private.sync_admin_notifications_on_role()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, pg_temp
as $function$
begin
  if new.role is distinct from 'admin' then
    return new;
  end if;

  if tg_op = 'UPDATE' and old.role is not distinct from new.role then
    return new;
  end if;

  with source_notifications as (
    select distinct on (
      n.type,
      n.message,
      n.link,
      date_trunc('second', n.created_at)
    )
      n.title,
      n.message,
      n.link,
      n.category,
      n.priority,
      n.type,
      n.metadata,
      n.created_at
    from public.notifications as n
    join public.users as source_admin
      on source_admin.id = n.user_id
     and source_admin.role = 'admin'
    where coalesce(n.link, '') like '/admin/%'
       or n.type in ('new_order', 'low_stock', 'product_update', 'order_cancelled')
    order by
      n.type,
      n.message,
      n.link,
      date_trunc('second', n.created_at),
      n.created_at,
      n.id
  )
  insert into public.notifications (
    user_id,
    title,
    message,
    link,
    category,
    priority,
    type,
    metadata,
    read_status,
    read_at,
    created_at
  )
  select
    new.id,
    source.title,
    source.message,
    source.link,
    source.category,
    source.priority,
    source.type,
    source.metadata,
    false,
    null,
    source.created_at
  from source_notifications as source
  where not exists (
    select 1
    from public.notifications as existing
    where existing.user_id = new.id
      and existing.type is not distinct from source.type
      and existing.message = source.message
      and existing.link is not distinct from source.link
      and date_trunc('second', existing.created_at) =
          date_trunc('second', source.created_at)
  );

  return new;
end;
$function$;

drop trigger if exists users_sync_admin_notifications on public.users;
create trigger users_sync_admin_notifications
after insert or update of role on public.users
for each row
execute function private.sync_admin_notifications_on_role();

-- Trigger functions are not callable as a public RPC surface.
revoke all on function private.sync_admin_notifications_on_role()
  from public, anon, authenticated, service_role;

commit;
