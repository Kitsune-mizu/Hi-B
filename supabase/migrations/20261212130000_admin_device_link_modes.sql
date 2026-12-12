-- Explicitly separate single-device administrators from multi-device operators.
-- Existing admin accounts remain linked by default; only trusted database
-- administration should set this flag to false.

begin;

alter table public.users
  add column if not exists device_link_required boolean not null default true;

comment on column public.users.device_link_required is
  'True requires a single bound admin browser/Auth session; false enables multi-device admin/operator session management.';

commit;
