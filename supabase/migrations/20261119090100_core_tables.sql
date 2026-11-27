-- Hikaru Bouken database rebuild (draft)
-- Purpose: define the source-driven identity, catalog, cart, commerce, profile,
-- review, and order schema.
-- Depends on: 20261119090000_foundation.sql.
-- Notes: order totals are USD. Monetary values use cent precision. Historic
-- breakdown columns remain nullable; new checkout writes all four breakdown values.
-- Product tax_rate/payment_methods are retained as admin-editable metadata but are
-- not checkout authorities.

create table if not exists public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  name text,
  email text not null unique,
  phone text,
  address text,
  country text,
  province text,
  city text,
  district text,
  subdistrict text,
  postal_code text,
  street text,
  avatar_url text,
  role text not null default 'customer'
    check (role in ('customer', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text,
  brand text,
  category text,
  price numeric(12, 2) not null check (price >= 0),
  discount_price numeric(12, 2) check (discount_price is null or discount_price >= 0),
  stock integer not null default 0 check (stock >= 0),
  image_url text,
  image_urls text[],
  tags text[],
  tax_rate numeric(5, 2) check (tax_rate is null or tax_rate between 0 and 100),
  payment_methods text[],
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.cart (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  quantity integer not null check (quantity > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint cart_user_product_key unique (user_id, product_id)
);

create table if not exists public.wishlist (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint wishlist_user_product_key unique (user_id, product_id)
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users (id) on delete set null,
  order_number text not null unique,
  currency char(3) not null default 'USD' check (currency = 'USD'),
  total_price numeric(12, 2) not null check (total_price >= 0),
  subtotal numeric(12, 2) check (subtotal is null or subtotal >= 0),
  tax_rate numeric(5, 2) check (tax_rate is null or tax_rate between 0 and 100),
  tax_amount numeric(12, 2) check (tax_amount is null or tax_amount >= 0),
  shipping_amount numeric(12, 2)
    check (shipping_amount is null or shipping_amount >= 0),
  payment_method text not null check (payment_method in ('card', 'cod')),
  shipping_method text not null
    check (shipping_method in ('standard', 'express')),
  carrier text not null,
  shipping_address text not null,
  status text not null default 'pending'
    check (status in (
      'pending',
      'processing',
      'confirmed',
      'preparing',
      'shipped',
      'delivered',
      'cancelled',
      'canceled_request'
    )),
  tracking_number text,
  cancel_reason text,
  notes text check (notes is null or length(notes) <= 500),
  processed_at timestamptz,
  invoice_url text,
  checkout_idempotency_key uuid,
  stock_deducted_at timestamptz,
  stock_restored_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint orders_carrier_for_shipping_method check (
    (shipping_method = 'standard' and carrier in ('dhl', 'jne', 'jnt'))
    or
    (shipping_method = 'express' and carrier in ('dhl', 'fedex'))
  )
);

create unique index if not exists orders_user_checkout_idempotency_key
  on public.orders (user_id, checkout_idempotency_key)
  where checkout_idempotency_key is not null;

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  product_name_snapshot text not null,
  quantity integer not null check (quantity > 0),
  price numeric(12, 2) not null check (price >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.user_profile_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  entry_type text not null check (entry_type in ('name', 'phone', 'address')),
  entry_value text not null,
  label text,
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  order_id uuid references public.orders (id) on delete set null,
  rating smallint not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint reviews_user_product_key unique (user_id, product_id)
);

create index if not exists products_active_category_idx
  on public.products (is_active, category);
create index if not exists orders_user_created_idx
  on public.orders (user_id, created_at desc);
create index if not exists orders_status_created_idx
  on public.orders (status, created_at desc);
create index if not exists order_items_order_id_idx on public.order_items (order_id);
create index if not exists order_items_product_id_idx on public.order_items (product_id);
create index if not exists user_profile_entries_user_type_primary_idx
  on public.user_profile_entries (user_id, entry_type, is_primary desc);
create index if not exists reviews_product_created_idx
  on public.reviews (product_id, created_at desc);

alter table public.users enable row level security;
alter table public.products enable row level security;
alter table public.cart enable row level security;
alter table public.wishlist enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.user_profile_entries enable row level security;
alter table public.reviews enable row level security;
