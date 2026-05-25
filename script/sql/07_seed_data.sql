-- =====================================================
-- 07_SEED_DATA.SQL  [TESTING ONLY]
-- Hikaru Bouken – E-Commerce System
-- =====================================================
-- Purpose : Insert sample products and test users for
--           local / staging / QA environments.
--
-- !! DO NOT RUN IN PRODUCTION !!
--
-- Run order: 7th – after 06_cron_automation.sql
-- Idempotent: YES  (ON CONFLICT DO NOTHING / DO UPDATE)
-- Independent: YES – skipping this file does not break
--              any other script or application feature.
-- =====================================================
--
-- HOW TO USE
-- ──────────────────────────────────────────────────
-- STEP A – Create test users in Supabase Dashboard:
--   Authentication → Users → Invite / Add user
--
--   Test Admin:
--     Email    : admin-test@hikaru.jp
--     Password : (set in dashboard)
--     ✓ Mark email as confirmed
--
--   Test Customer:
--     Email    : customer-test@hikaru.jp
--     Password : (set in dashboard)
--     ✓ Mark email as confirmed
--
-- STEP B – Run this script.
--   It will find those auth users and:
--     • Sync their profile into public.users
--     • Set correct role  (admin / customer)
--     • Mark email as verified in auth.users
--     • Insert sample products, a review, and
--       notification settings
-- =====================================================

-- =====================================================
-- GUARD: refuse to run on likely-production schemas
-- =====================================================
-- If you really need to bypass this check, comment it out.
do $$
begin
  if exists (
    select 1 from public.users
    where role = 'admin'
      and email not like '%test%'
      and email not like '%hikaru.jp'
    limit 1
  ) then
    raise exception
      'Seed script aborted: production admin accounts detected. '
      'Run 08_admin_setup.sql for production user management instead.';
  end if;
end $$;

-- =====================================================
-- SECTION 1 – SYNC TEST ADMIN USER
-- =====================================================

do $$
declare
  v_admin_id uuid;
begin
  -- Look up the auth user created via Supabase Dashboard
  select id into v_admin_id
  from auth.users
  where email = 'admin-test@hikaru.jp'
  limit 1;

  if v_admin_id is null then
    raise notice
      '[SEED] Test admin not found in auth.users. '
      'Create admin-test@hikaru.jp in the Supabase Dashboard first.';
    return;
  end if;

  -- Ensure email is verified so the account is usable
  update auth.users
  set email_confirmed_at = coalesce(email_confirmed_at, now())
  where id = v_admin_id;

  -- Upsert into public.users with role = admin
  insert into public.users (id, name, email, role)
  values (v_admin_id, 'Test Admin', 'admin-test@hikaru.jp', 'admin')
  on conflict (id) do update
    set role       = 'admin',
        name       = 'Test Admin',
        updated_at = now();

  -- Ensure notification settings row exists
  insert into public.notification_settings (user_id)
  values (v_admin_id)
  on conflict (user_id) do nothing;

  raise notice '[SEED] Test admin ready: %', v_admin_id;
end $$;

-- =====================================================
-- SECTION 2 – SYNC TEST CUSTOMER USER
-- =====================================================

do $$
declare
  v_customer_id uuid;
begin
  select id into v_customer_id
  from auth.users
  where email = 'customer-test@hikaru.jp'
  limit 1;

  if v_customer_id is null then
    raise notice
      '[SEED] Test customer not found in auth.users. '
      'Create customer-test@hikaru.jp in the Supabase Dashboard first.';
    return;
  end if;

  update auth.users
  set email_confirmed_at = coalesce(email_confirmed_at, now())
  where id = v_customer_id;

  insert into public.users (id, name, email, role)
  values (v_customer_id, 'Test Customer', 'customer-test@hikaru.jp', 'customer')
  on conflict (id) do update
    set role       = 'customer',
        name       = 'Test Customer',
        updated_at = now();

  insert into public.notification_settings (user_id, email_notifications, order_updates, promotions)
  values (v_customer_id, true, true, false)
  on conflict (user_id) do nothing;

  raise notice '[SEED] Test customer ready: %', v_customer_id;
end $$;

-- =====================================================
-- SECTION 3 – SAMPLE PRODUCTS
-- =====================================================

insert into public.products (
  name, slug, description, brand, category,
  price, stock, image_url, tax_rate, is_active
)
values
  (
    'Samurai Sword – Premium Edition',
    'samurai-sword-premium',
    'Handcrafted traditional Japanese katana with authentic high-carbon steel blade and hand-lacquered wooden scabbard.',
    'Hikaru Blades', 'Weapons',
    29999.99, 15,
    'https://images.unsplash.com/photo-1626992917529-b4055d4ece96?w=500',
    10, true
  ),
  (
    'Kimono – Traditional Silk',
    'kimono-silk-traditional',
    'Luxurious silk kimono with hand-painted floral patterns. Perfect for formal occasions and tea ceremonies.',
    'Tokyo Textiles', 'Clothing',
    8999.99, 25,
    'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=500',
    10, true
  ),
  (
    'Cherry Blossom Tea Set',
    'cherry-blossom-tea-set',
    'Beautiful ceramic tea set featuring delicate cherry blossom motifs. Includes teapot and 6 cups.',
    'Zen Ceramics', 'Home & Kitchen',
    2499.99, 40,
    'https://images.unsplash.com/photo-1597318972449-ec0b0c65a13f?w=500',
    10, true
  ),
  (
    'Katana Training Wooden Sword',
    'katana-training-wood',
    'Durable white oak bokken for safe sword practice. Regulation weight and balance.',
    'Hikaru Blades', 'Sports',
    599.99, 50,
    'https://images.unsplash.com/photo-1590080876-5bde3c6d1d8c?w=500',
    10, true
  ),
  (
    'Jade Dragon Pendant',
    'jade-dragon-pendant',
    'Exquisite natural jade dragon pendant on 925 silver chain. Symbol of power and prosperity.',
    'Ancient Arts', 'Jewelry',
    1899.99, 20,
    'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=500',
    10, true
  ),
  (
    'Japanese Calligraphy Brush Set',
    'calligraphy-brush-set',
    'Professional wolf-hair brush set for traditional shodo calligraphy. Set of 6 brushes.',
    'Art Masters', 'Art & Crafts',
    1299.99, 35,
    'https://images.unsplash.com/photo-1604992716519-c8eef7f234ce?w=500',
    10, true
  ),
  (
    'Futon Mattress – Premium Cotton',
    'futon-mattress-premium',
    'Traditional 100% long-staple cotton futon. Foldable, breathable, and hypoallergenic.',
    'Comfort Living', 'Home & Kitchen',
    4999.99, 12,
    'https://images.unsplash.com/photo-1531229413299-184e83e13f8c?w=500',
    10, true
  ),
  (
    'Hakama – Traditional Formal Wear',
    'hakama-traditional-formal',
    'Authentic pleated hakama in polyester-silk blend. Suitable for martial arts and formal ceremonies.',
    'Tokyo Textiles', 'Clothing',
    3999.99, 18,
    'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=500',
    10, true
  ),
  (
    'Daruma Doll – Lucky Charm',
    'daruma-doll-lucky',
    'Traditional red papier-mâché daruma. Set your goal, paint one eye; achieve it, paint the other.',
    'Artisan Crafts', 'Home Decor',
    899.99, 60,
    'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=500',
    10, true
  ),
  (
    'Sushi Chef Knife Set',
    'sushi-chef-knife-set',
    'Professional VG-10 stainless steel knife set: yanagiba, deba, and usuba. Hand-forged in Sakai.',
    'Master Chef', 'Home & Kitchen',
    6999.99, 8,
    'https://images.unsplash.com/photo-1575456337141-e8d2547b5e07?w=500',
    10, true
  )
on conflict (slug) do nothing;

-- =====================================================
-- SECTION 4 – SAMPLE REVIEW
-- (requires test customer + first product to exist)
-- =====================================================

do $$
declare
  v_customer_id uuid;
  v_product_id  uuid;
begin
  select id into v_customer_id
  from public.users where email = 'customer-test@hikaru.jp' limit 1;

  select id into v_product_id
  from public.products where slug = 'samurai-sword-premium' limit 1;

  if v_customer_id is null or v_product_id is null then
    raise notice '[SEED] Skipping sample review – user or product not found.';
    return;
  end if;

  insert into public.reviews (user_id, product_id, rating, comment)
  values (
    v_customer_id,
    v_product_id,
    5,
    'Excellent quality! The blade is perfectly balanced and the scabbard finish is immaculate. Very fast delivery.'
  )
  on conflict (user_id, product_id) do nothing;

  raise notice '[SEED] Sample review inserted.';
end $$;

-- =====================================================
-- SECTION 5 – SAMPLE CART ITEM
-- =====================================================

do $$
declare
  v_customer_id uuid;
  v_product_id  uuid;
begin
  select id into v_customer_id
  from public.users where email = 'customer-test@hikaru.jp' limit 1;

  select id into v_product_id
  from public.products where slug = 'cherry-blossom-tea-set' limit 1;

  if v_customer_id is null or v_product_id is null then
    raise notice '[SEED] Skipping sample cart – user or product not found.';
    return;
  end if;

  insert into public.cart (user_id, product_id, quantity)
  values (v_customer_id, v_product_id, 2)
  on conflict (user_id, product_id) do nothing;

  raise notice '[SEED] Sample cart item inserted.';
end $$;

-- =====================================================
-- VERIFICATION SUMMARY
-- =====================================================

select 'Products'              as entity, count(*) as total from public.products
union all
select 'Users',                count(*) from public.users
union all
select 'Admin users',          count(*) from public.users where role = 'admin'
union all
select 'Notification Settings',count(*) from public.notification_settings
union all
select 'Reviews',              count(*) from public.reviews
union all
select 'Cart items',           count(*) from public.cart;
