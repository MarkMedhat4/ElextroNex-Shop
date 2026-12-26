-- ElectroNex V2: coupons, promotional offers and bulk-order discounts. Additive; safe to run again.
create table if not exists coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9-]{3,30}$'),
  kind text not null check (kind in ('percent','fixed')),
  value int not null check (value > 0),                 -- percent: 1-90; fixed: piastres
  min_subtotal_cents int not null default 0 check (min_subtotal_cents >= 0),
  min_items int not null default 0 check (min_items >= 0), -- bulk / group orders: minimum total quantity
  max_uses int check (max_uses is null or max_uses > 0),
  per_user_limit int not null default 1 check (per_user_limit > 0),
  used_count int not null default 0 check (used_count >= 0),
  starts_at timestamptz,
  ends_at timestamptz,
  is_active boolean not null default true,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint coupons_percent_range check (kind <> 'percent' or value <= 90),
  constraint coupons_window check (starts_at is null or ends_at is null or ends_at > starts_at)
);
drop trigger if exists coupons_updated on coupons;
create trigger coupons_updated before update on coupons for each row execute function set_updated_at();

create table if not exists coupon_redemptions (
  order_id uuid primary key references orders(id) on delete cascade,
  coupon_id uuid not null references coupons(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete cascade,
  discount_cents int not null check (discount_cents >= 0),
  released boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists coupon_redemptions_user_idx on coupon_redemptions(coupon_id, user_id);
alter table coupons enable row level security;            -- service role only (codes are not listable)
alter table coupon_redemptions enable row level security; -- service role only

-- Returns the discount in piastres, or raises COUPON_<reason>. Locks the coupon row.
create or replace function coupon_discount(p_code text, p_user uuid, p_subtotal int, p_items int)
returns int language plpgsql security definer set search_path = public as $$
declare c coupons%rowtype; d int; mine int;
begin
  select * into c from coupons where code = upper(trim(p_code)) for update;
  if not found or not c.is_active then raise exception 'COUPON_INVALID'; end if;
  if (c.starts_at is not null and now() < c.starts_at) or (c.ends_at is not null and now() > c.ends_at) then raise exception 'COUPON_EXPIRED'; end if;
  if p_subtotal < c.min_subtotal_cents then raise exception 'COUPON_MIN_SUBTOTAL'; end if;
  if p_items < c.min_items then raise exception 'COUPON_MIN_ITEMS'; end if;
  if c.max_uses is not null and c.used_count >= c.max_uses then raise exception 'COUPON_USED_UP'; end if;
  select count(*) into mine from coupon_redemptions where coupon_id = c.id and user_id = p_user and not released;
  if mine >= c.per_user_limit then raise exception 'COUPON_ALREADY_USED'; end if;
  d := case c.kind when 'percent' then floor(p_subtotal::numeric * c.value / 100)::int else c.value end;
  return least(d, p_subtotal);
end $$;

-- V1 create_order is unchanged; this wraps it and applies the discount in the same transaction,
-- so an invalid coupon rolls back the whole order.
create or replace function create_order_with_coupon(p_user uuid, p_items jsonb, p_shipping jsonb, p_payment_method payment_method, p_code text)
returns table (order_id uuid, order_no text, total_cents int, discount_cents int) language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_no text; v_sub int; v_ship int; v_qty int; v_disc int; v_coupon uuid; v_total int;
begin
  select r.order_id, r.order_no into v_id, v_no from create_order(p_user, p_items, p_shipping, p_payment_method) r;
  select o.subtotal_cents, o.shipping_cents into v_sub, v_ship from orders o where o.id = v_id;
  select coalesce(sum(i.quantity), 0)::int into v_qty from order_items i where i.order_id = v_id;
  v_disc := coupon_discount(p_code, p_user, v_sub, v_qty);
  v_total := v_sub - v_disc + v_ship;
  select c.id into v_coupon from coupons c where c.code = upper(trim(p_code));
  update orders o set discount_cents = v_disc, total_cents = v_total where o.id = v_id;
  update payments p set amount_cents = v_total where p.order_id = v_id;
  update coupons c set used_count = c.used_count + 1 where c.id = v_coupon;
  insert into coupon_redemptions(order_id, coupon_id, user_id, discount_cents) values (v_id, v_coupon, p_user, v_disc);
  return query select v_id, v_no, v_total, v_disc;
end $$;

-- A cancelled order gives the coupon use back.
create or replace function release_coupon() returns trigger language plpgsql security definer set search_path = public as $$
declare v_coupon uuid;
begin
  if new.status = 'cancelled' and old.status is distinct from 'cancelled' then
    update coupon_redemptions set released = true where order_id = new.id and not released returning coupon_id into v_coupon;
    if v_coupon is not null then update coupons set used_count = greatest(used_count - 1, 0) where id = v_coupon; end if;
  end if;
  return new;
end $$;
drop trigger if exists orders_release_coupon on orders;
create trigger orders_release_coupon after update of status on orders for each row execute function release_coupon();

revoke all on function coupon_discount(text, uuid, int, int) from public, anon, authenticated;
revoke all on function create_order_with_coupon(uuid, jsonb, jsonb, payment_method, text) from public, anon, authenticated;
grant execute on function coupon_discount(text, uuid, int, int) to service_role;
grant execute on function create_order_with_coupon(uuid, jsonb, jsonb, payment_method, text) to service_role;
