-- DEVELOPMENT / TEST FIXTURES ONLY.
-- Run only against a disposable local database after applying all migrations.
-- Prices are copied from the archived script/sql/07_seed_data.sql fixtures and
-- are not production/business prices. No users, credentials, or roles are seeded.

insert into public.products (
  name,
  slug,
  description,
  brand,
  category,
  price,
  stock,
  is_active
)
values
  (
    'Cherry Blossom Tea Set',
    'cherry-blossom-tea-set',
    'Development fixture product.',
    'Zen Ceramics',
    'Home & Kitchen',
    2499.99,
    40,
    true
  ),
  (
    'Japanese Calligraphy Brush Set',
    'calligraphy-brush-set',
    'Development fixture product.',
    'Art Masters',
    'Art & Crafts',
    1299.99,
    35,
    true
  ),
  (
    'Daruma Doll – Lucky Charm',
    'daruma-doll-lucky',
    'Development fixture product.',
    'Artisan Crafts',
    'Home Decor',
    899.99,
    60,
    true
  )
on conflict (slug) do nothing;
