-- Secure public review author access.
-- Expose only reviewer ID and name; keep user profiles private.

-- Remove the policy that exposed complete reviewer profile rows.
drop policy if exists users_public_review_names
on public.users;

-- Remove public access to the users table and its previously granted columns.
revoke select on table public.users from public, anon;
revoke select (id, name) on table public.users from public, anon;

-- Expose only ID and name of users who have written reviews.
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
);

-- Use trusted owner privileges for this deliberately limited public view.
alter view public.review_authors owner to postgres;

revoke all on public.review_authors
from public, anon, authenticated, service_role;

grant select on public.review_authors
to anon, authenticated;

comment on view public.review_authors is
'Public-safe view exposing only ID and name of users who have written reviews.';