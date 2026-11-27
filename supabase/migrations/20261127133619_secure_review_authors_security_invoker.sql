begin;

create or replace function private.get_public_review_authors()
returns table (id uuid, name text)
language sql
stable
security definer
set search_path = pg_catalog, pg_temp
as $function$
  select u.id, u.name
  from public.users as u
  where exists (
    select 1
    from public.reviews as r
    where r.user_id = u.id
      and r.is_anonymous = false
  );
$function$;

alter function private.get_public_review_authors() owner to postgres;
revoke all on function private.get_public_review_authors() from public, anon, authenticated, service_role;
grant usage on schema private to anon, authenticated;
grant execute on function private.get_public_review_authors() to anon, authenticated;

create or replace view public.review_authors
with (security_barrier = true, security_invoker = true)
as
select authors.id, authors.name
from private.get_public_review_authors() as authors;

alter view public.review_authors owner to postgres;
revoke all on public.review_authors from public, anon, authenticated, service_role;
grant select on public.review_authors to anon, authenticated;
comment on view public.review_authors is 'Public-safe view exposing only ID and name of users with non-anonymous reviews; source access is mediated by a restricted private function.';

commit;
