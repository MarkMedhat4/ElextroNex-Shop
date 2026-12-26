-- ElectroNex V2: admin roles, sub-categories, inventory history, private internal notes.
-- Additive and safe to run more than once. Apply after 0001-0005.

-- ── Admin roles ────────────────────────────────────────────────────────────
alter table admin_users add column if not exists role text not null default 'owner';
alter table admin_users drop constraint if exists admin_users_role_check;
alter table admin_users add constraint admin_users_role_check check (role in ('owner','manager','staff'));

create or replace function protect_last_owner() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.role = 'owner' and (tg_op = 'DELETE' or new.role <> 'owner')
     and not exists (select 1 from admin_users where role = 'owner' and user_id <> old.user_id) then
    raise exception 'LAST_OWNER';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
drop trigger if exists admin_users_last_owner on admin_users;
create trigger admin_users_last_owner before update or delete on admin_users for each row execute function protect_last_owner();

-- ── Sub-categories (one level) ─────────────────────────────────────────────
alter table categories add column if not exists parent_id uuid references categories(id) on delete set null;
create index if not exists categories_parent_idx on categories(parent_id);

create or replace function check_category_depth() returns trigger language plpgsql set search_path = public as $$
begin
  if new.parent_id is null then return new; end if;
  if new.parent_id = new.id then raise exception 'CATEGORY_PARENT_SELF'; end if;
  if exists (select 1 from categories where id = new.parent_id and parent_id is not null)
     or exists (select 1 from categories where parent_id = new.id) then
    raise exception 'CATEGORY_TOO_DEEP';
  end if;
  return new;
end $$;
drop trigger if exists categories_depth on categories;
create trigger categories_depth before insert or update of parent_id on categories for each row execute function check_category_depth();

-- Filtering by a parent category also returns products of its sub-categories.
create or replace function search_products(p_q text default null, p_category text default null, p_sort text default 'newest',
  p_in_stock boolean default false, p_min int default null, p_max int default null, p_limit int default 24, p_offset int default 0)
returns table (id uuid, total_count bigint) language sql stable security invoker as $$
  with base as (
    select p.id, p.created_at, p.price_cents, p.name_en
    from products p left join categories c on c.id = p.category_id
    where p.status = 'active' and p.price_cents is not null
      and (p_category is null or c.slug = p_category or c.parent_id in (select pc.id from categories pc where pc.slug = p_category))
      and (p_min is null or p.price_cents >= p_min) and (p_max is null or p.price_cents <= p_max)
      and (not p_in_stock or not p.track_inventory or p.stock_quantity > 0)
      and (p_q is null or length(trim(p_q)) = 0
           or p.name_en ilike '%' || replace(replace(replace(trim(p_q),'\','\\'),'%','\%'),'_','\_') || '%'
           or p.name_ar ilike '%' || replace(replace(replace(trim(p_q),'\','\\'),'%','\%'),'_','\_') || '%'
           or p.sku ilike '%' || replace(replace(replace(trim(p_q),'\','\\'),'%','\%'),'_','\_') || '%'
           or c.name_en ilike '%' || replace(replace(replace(trim(p_q),'\','\\'),'%','\%'),'_','\_') || '%'
           or c.name_ar ilike '%' || replace(replace(replace(trim(p_q),'\','\\'),'%','\%'),'_','\_') || '%')
  )
  select id, count(*) over () as total_count from base
  order by
    case when p_sort = 'price_asc' then price_cents end asc nulls last,
    case when p_sort = 'price_desc' then price_cents end desc nulls last,
    case when p_sort = 'name_asc' then name_en end asc,
    created_at desc
  limit least(greatest(p_limit,1),100) offset greatest(p_offset,0)
$$;

-- ── Inventory history ──────────────────────────────────────────────────────
alter table products add column if not exists low_stock_threshold int not null default 5 check (low_stock_threshold >= 0);

create table if not exists stock_movements (
  id bigint generated always as identity primary key,
  product_id uuid not null references products(id) on delete cascade,
  delta int not null,
  stock_after int not null,
  reason text not null default 'adjustment' check (reason in ('adjustment','order','cancel','initial','restock','correction','damage','return')),
  order_id uuid references orders(id) on delete set null,
  actor_id uuid references auth.users(id) on delete set null,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists stock_movements_product_idx on stock_movements(product_id, created_at desc);
alter table stock_movements enable row level security; -- service role only

-- Every stock change is recorded, whichever code path made it. Context is passed in transaction-local settings.
create or replace function record_stock_movement() returns trigger language plpgsql security definer set search_path = public as $$
declare d int; r text;
begin
  d := new.stock_quantity - (case when tg_op = 'UPDATE' then old.stock_quantity else 0 end);
  if d = 0 then return new; end if;
  r := coalesce(nullif(current_setting('enx.stock_reason', true), ''), case when tg_op = 'INSERT' then 'initial' else 'adjustment' end);
  insert into stock_movements(product_id, delta, stock_after, reason, order_id, actor_id, note)
  values (new.id, d, new.stock_quantity, r,
    nullif(current_setting('enx.order_id', true), '')::uuid,
    nullif(current_setting('enx.actor', true), '')::uuid,
    nullif(current_setting('enx.stock_note', true), ''));
  return new;
end $$;
drop trigger if exists products_stock_history on products;
create trigger products_stock_history after insert or update of stock_quantity on products for each row execute function record_stock_movement();

create or replace function tag_order_stock_context() returns trigger language plpgsql as $$
begin
  perform set_config('enx.order_id', new.id::text, true);
  perform set_config('enx.stock_reason', 'order', true);
  return new;
end $$;
drop trigger if exists orders_stock_context on orders;
create trigger orders_stock_context after insert on orders for each row execute function tag_order_stock_context();

-- Same behaviour as V1, plus it labels the restored stock in the history.
create or replace function cancel_order(p_order uuid) returns void language plpgsql security definer set search_path = public as $$
declare o orders%rowtype; it order_items%rowtype;
begin
  select * into o from orders where id = p_order for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if o.status = 'cancelled' then return; end if;
  perform set_config('enx.order_id', p_order::text, true);
  perform set_config('enx.stock_reason', 'cancel', true);
  for it in select * from order_items where order_id = p_order loop
    update products set stock_quantity = stock_quantity + it.quantity where id = it.product_id and track_inventory;
    update products set sold_count = greatest(sold_count - it.quantity, 0) where id = it.product_id;
  end loop;
  update orders set status = 'cancelled' where id = p_order;
end $$;
revoke all on function cancel_order(uuid) from public, anon, authenticated;
grant execute on function cancel_order(uuid) to service_role;

-- Manual stock change from the admin dashboard. Never lets stock go below zero.
create or replace function adjust_stock(p_product uuid, p_delta int, p_reason text, p_note text, p_actor uuid)
returns int language plpgsql security definer set search_path = public as $$
declare cur int; nxt int;
begin
  if p_delta = 0 or abs(p_delta) > 1000000 then raise exception 'INVALID_DELTA'; end if;
  if p_reason not in ('adjustment','restock','correction','damage','return') then raise exception 'INVALID_REASON'; end if;
  select stock_quantity into cur from products where id = p_product for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  nxt := cur + p_delta;
  if nxt < 0 then raise exception 'INSUFFICIENT_STOCK'; end if;
  perform set_config('enx.stock_reason', p_reason, true);
  perform set_config('enx.order_id', '', true);
  perform set_config('enx.actor', coalesce(p_actor::text, ''), true);
  perform set_config('enx.stock_note', left(coalesce(p_note, ''), 300), true);
  update products set stock_quantity = nxt, track_inventory = true where id = p_product;
  return nxt;
end $$;
revoke all on function adjust_stock(uuid, int, text, text, uuid) from public, anon, authenticated;
grant execute on function adjust_stock(uuid, int, text, text, uuid) to service_role;

-- ── Private internal notes ─────────────────────────────────────────────────
-- V1 stored admin notes on rows that the customer may read through RLS (orders, buy/sell requests).
-- They are moved into a table with no customer access.
create table if not exists internal_notes (
  entity text not null,
  entity_id uuid not null,
  note text not null,
  updated_at timestamptz not null default now(),
  primary key (entity, entity_id)
);
alter table internal_notes enable row level security; -- service role only

create or replace function move_admin_note() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.admin_notes is not null then
    if new.admin_notes <> '' then
      insert into internal_notes(entity, entity_id, note) values (tg_table_name, new.id, new.admin_notes)
      on conflict (entity, entity_id) do update set note = excluded.note, updated_at = now();
    end if;
    new.admin_notes := null;
  end if;
  return new;
end $$;
do $$ declare t text; begin
  foreach t in array array['orders','buy_requests','sell_requests'] loop
    execute format('drop trigger if exists %I_private_note on %I', t, t);
    execute format('create trigger %I_private_note before insert or update of admin_notes on %I for each row execute function move_admin_note()', t, t);
    execute format('update %I set admin_notes = admin_notes where admin_notes is not null', t);
  end loop; end $$;
