UPDATE public.users
SET device_link_required = false
WHERE email = 'admin2@hikaru.jp'
  AND role = 'admin';