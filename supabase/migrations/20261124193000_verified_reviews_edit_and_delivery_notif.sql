-- Enforce delivered-order verification (1 review per delivered order), 24h edit/delete window,
-- and automatic review invitation notifications upon order delivery.

alter table public.reviews
  drop constraint if exists reviews_user_product_key;

alter table public.reviews
  drop constraint if exists reviews_user_order_product_key;

alter table public.reviews
  add constraint reviews_user_order_product_key unique (user_id, order_id, product_id);

create index if not exists idx_reviews_order_id on public.reviews(order_id);

create or replace function private.validate_review_data()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, pg_temp
as $$
begin
  if not private.validate_rating(new.rating) then
    raise exception 'Invalid review rating: %', new.rating;
  end if;

  if tg_op = 'INSERT' then
    if new.order_id is null then
      raise exception 'A delivered order is required to submit a review';
    end if;

    if not exists (
      select 1
      from public.orders as o
      join public.order_items as oi on oi.order_id = o.id
      where o.id = new.order_id
        and o.user_id = new.user_id
        and o.status = 'delivered'
        and oi.product_id = new.product_id
    ) then
      raise exception 'You can only review products from your delivered orders';
    end if;
  elsif tg_op = 'UPDATE' then
    if new.user_id is distinct from old.user_id
       or new.product_id is distinct from old.product_id
       or new.order_id is distinct from old.order_id then
      raise exception 'Review ownership and order reference cannot be modified';
    end if;

    if now() > old.created_at + interval '24 hours' then
      raise exception 'Reviews can only be edited within 24 hours of submission';
    end if;
  end if;

  return new;
end;
$$;

grant update (rating, comment, is_anonymous) on public.reviews to authenticated;

drop policy if exists "reviews_owner_update" on public.reviews;
create policy "reviews_owner_update"
on public.reviews for update
to authenticated
using (
  user_id = auth.uid()
  and created_at >= now() - interval '24 hours'
)
with check (
  user_id = auth.uid()
  and created_at >= now() - interval '24 hours'
);

drop policy if exists "reviews_owner_delete" on public.reviews;
create policy "reviews_owner_delete"
on public.reviews for delete
to authenticated
using (
  user_id = auth.uid()
  and created_at >= now() - interval '24 hours'
);

create or replace function private.notify_review_on_order_delivered()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, pg_temp
as $$
begin
  if new.user_id is null then
    return new;
  end if;

  if coalesce(
    (select ns.app_order_delivered from public.notification_settings as ns where ns.user_id = new.user_id),
    true
  ) = false then
    return new;
  end if;

  insert into public.notifications (
    user_id,
    title,
    message,
    link,
    category,
    priority,
    type,
    metadata
  )
  select distinct
    new.user_id,
    'Package Delivered - Rate Your Item',
    format(
      'Your order #%s has been delivered! Tap to rate and review %s.',
      new.order_number,
      p.name
    ),
    format('/products/%s#reviews', p.slug),
    'orders',
    'normal',
    'review_reminder',
    jsonb_build_object(
      'order_id', new.id,
      'order_number', new.order_number,
      'product_id', p.id,
      'product_slug', p.slug
    )
  from public.order_items as oi
  join public.products as p on p.id = oi.product_id
  where oi.order_id = new.id
    and not exists (
      select 1
      from public.reviews as r
      where r.user_id = new.user_id
        and r.order_id = new.id
        and r.product_id = p.id
    );

  return new;
end;
$$;

drop trigger if exists trg_notify_review_on_order_delivered on public.orders;
create trigger trg_notify_review_on_order_delivered
  after update of status on public.orders
  for each row
  when (old.status is distinct from new.status and new.status = 'delivered')
  execute function private.notify_review_on_order_delivered();