SELECT
  u.id,
  u.email,
  u.device_link_required,
  CASE
    WHEN u.device_link_required = true THEN 'LINKED DEVICE'
    ELSE 'MULTI-DEVICE'
  END AS account_mode,
  (d.user_id IS NOT NULL) AS has_device_binding,
  d.device_label,
  d.linked_at,
  d.last_seen_at
FROM public.users u
LEFT JOIN public.admin_device_links d
  ON d.user_id = u.id
WHERE u.role = 'admin'
ORDER BY u.email;