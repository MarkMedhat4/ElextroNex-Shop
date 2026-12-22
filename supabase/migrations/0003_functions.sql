-- Atomic rate limiter
create or replace function rate_limit_hit(p_key text, p_window_seconds int, p_max int) returns boolean
language plpgsql security definer set search_path = public as $$
declare r rate_limits;
begin
  insert into rate_limits(key, hits, window_start) values (p_key, 1, now())
  on conflict (key) do update set
    hits = case when rate_limits.window_start < now() - make_interval(secs => p_window_seconds) then 1 else rate_limits.hits + 1 end,
    window_start = case when rate_limits.window_start < now() - make_interval(secs => p_window_seconds) then now() else rate_limits.window_start end
  returning * into r;
  return r.hits <= p_max;
end $$;

-- Search with parameters only (no string-built filters). Matches EN/AR name, SKU and category names.
create or replace function search_products(p_q text default null, p_category text default null, p_sort text default 'newest',
  p_in_stock boolean default false, p_min int default null, p_max int default null, p_limit int default 24, p_offset int default 0)
returns table (id uuid, total_count bigint) language sql stable security invoker as $$
  with base as (
    select p.id, p.created_at, p.price_cents, p.name_en
    from products p left join categories c on c.id = p.category_id
    where p.status = 'active' and p.price_cents is not null
      and (p_category is null or c.slug = p_category)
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

-- Transactional order creation. Prices/stock/shipping are computed HERE from trusted rows.
-- Executable by service_role only.
create or replace function create_order(p_user uuid, p_items jsonb, p_shipping jsonb, p_payment_method payment_method)
returns table (order_id uuid, order_no text, total_cents int) language plpgsql security definer set search_path = public as $$
declare
  it jsonb; prod products%rowtype; qty int; subtotal int := 0; ship int := 0; oid uuid := gen_random_uuid(); ono text;
  ss shipping_settings%rowtype; gov text;
begin
  if p_user is null then raise exception 'AUTH_REQUIRED'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'EMPTY_CART'; end if;
  if jsonb_array_length(p_items) > 100 then raise exception 'TOO_MANY_ITEMS'; end if;
  select * into ss from shipping_settings where id = 1;
  gov := p_shipping->>'governorate';
  ship := case when gov is not null and lower(gov) = any (select lower(x) from unnest(ss.free_governorates) x) then 0 else ss.standard_fee_cents end;
  ono := 'ENX-' || to_char(now() at time zone 'Africa/Cairo','YYYY') || '-' || lpad(nextval('order_no_seq')::text, 6, '0');

  insert into orders(id, order_no, user_id, payment_method, first_name, last_name, company, country, street, apartment, city, governorate, phone, email,
    customer_notes, subtotal_cents, shipping_cents, total_cents)
  values (oid, ono, p_user, p_payment_method, p_shipping->>'first_name', p_shipping->>'last_name', nullif(p_shipping->>'company',''),
    coalesce(p_shipping->>'country','Egypt'), p_shipping->>'street', nullif(p_shipping->>'apartment',''), p_shipping->>'city', gov,
    p_shipping->>'phone', p_shipping->>'email', nullif(p_shipping->>'notes',''), 0, ship, 0);

  for it in select * from jsonb_array_elements(p_items) loop
    qty := (it->>'quantity')::int;
    if qty is null or qty <= 0 or qty > 10000 then raise exception 'INVALID_QTY'; end if;
    select * into prod from products where id = (it->>'product_id')::uuid for update;
    if not found or prod.status <> 'active' or prod.price_cents is null then raise exception 'PRODUCT_UNAVAILABLE:%', it->>'product_id'; end if;
    if qty < prod.min_qty or (qty % prod.qty_step) <> 0 then raise exception 'INVALID_QTY:%', prod.sku; end if;
    if prod.track_inventory then
      if prod.stock_quantity < qty then raise exception 'OUT_OF_STOCK:%', prod.sku; end if;
      update products set stock_quantity = stock_quantity - qty where id = prod.id;
    end if;
    update products set sold_count = sold_count + qty where id = prod.id;
    insert into order_items(order_id, product_id, sku, name_en, name_ar, unit, unit_price_cents, quantity, line_total_cents)
    values (oid, prod.id, prod.sku, prod.name_en, prod.name_ar, prod.unit, prod.price_cents, qty, prod.price_cents * qty);
    subtotal := subtotal + prod.price_cents * qty;
  end loop;

  update orders set subtotal_cents = subtotal, total_cents = subtotal + ship where id = oid;
  insert into payments(order_id, method, amount_cents) values (oid, p_payment_method, subtotal + ship);
  return query select oid, ono, subtotal + ship;
end $$;
revoke all on function create_order(uuid, jsonb, jsonb, payment_method) from public, anon, authenticated;
grant execute on function create_order(uuid, jsonb, jsonb, payment_method) to service_role;
revoke all on function rate_limit_hit(text, int, int) from public, anon, authenticated;
grant execute on function rate_limit_hit(text, int, int) to service_role;

-- Cancel an order and restore tracked stock (service_role only)
create or replace function cancel_order(p_order uuid) returns void language plpgsql security definer set search_path = public as $$
declare o orders%rowtype; it order_items%rowtype;
begin
  select * into o from orders where id = p_order for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if o.status = 'cancelled' then return; end if;
  for it in select * from order_items where order_id = p_order loop
    update products set stock_quantity = stock_quantity + it.quantity where id = it.product_id and track_inventory;
    update products set sold_count = greatest(sold_count - it.quantity, 0) where id = it.product_id;
  end loop;
  update orders set status = 'cancelled' where id = p_order;
end $$;
revoke all on function cancel_order(uuid) from public, anon, authenticated;
grant execute on function cancel_order(uuid) to service_role;
