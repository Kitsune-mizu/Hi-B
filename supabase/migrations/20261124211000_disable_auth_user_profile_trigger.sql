-- Disable automatic profile creation after Supabase Auth signup.
-- The application creates public.users and notification_settings directly.

drop trigger if exists on_auth_user_created on auth.users;