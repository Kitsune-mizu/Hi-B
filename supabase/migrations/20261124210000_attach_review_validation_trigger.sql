-- Attach review validation function to reviews table.
-- Enforce delivered-order verification and 24-hour edit restrictions.

drop trigger if exists trg_validate_review on public.reviews;

create trigger trg_validate_review
  before insert or update on public.reviews
  for each row
  execute function private.validate_review_data();