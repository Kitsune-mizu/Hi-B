-- Add anonymous review support to public.reviews and exclude anonymous-only authors from public.review_authors

alter table public.reviews
  add column if not exists is_anonymous boolean not null default false;

create or replace view public.review_authors
with (security_barrier = true)
as
select
  u.id,
  u.name
from public.users as u
where exists (
  select 1
  from public.reviews as r
  where r.user_id = u.id
    and r.is_anonymous = false
);

alter view public.review_authors owner to postgres;

revoke all on public.review_authors
from public, anon, authenticated, service_role;

grant select on public.review_authors
to anon, authenticated;

comment on view public.review_authors is
'Public-safe view exposing only ID and name of users who have written non-anonymous reviews.';