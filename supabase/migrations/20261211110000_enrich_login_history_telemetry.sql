-- Enrich public.login_history with client IP address and User-Agent telemetry
alter table public.login_history
  add column if not exists ip_address text,
  add column if not exists user_agent text;