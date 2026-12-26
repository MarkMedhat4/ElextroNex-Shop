-- ElectroNex V2: dashboard figures computed in the database (not limited by the API row cap).
create or replace function admin_analytics() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'orders_total', (select count(*) from orders),
    'orders_cancelled', (select count(*) from orders where status = 'cancelled'),
    'revenue_cents', (select coalesce(sum(total_cents),0) from orders where payment_status = 'paid' and status <> 'cancelled'),
    'discount_cents', (select coalesce(sum(discount_cents),0) from orders where payment_status = 'paid' and status <> 'cancelled'),
    'customers', (select count(*) from profiles p where not exists (select 1 from admin_users a where a.user_id = p.id)),
    'customers_30d', (select count(*) from profiles p where p.created_at > now() - interval '30 days' and not exists (select 1 from admin_users a where a.user_id = p.id)),
    'repeat_customers', (select count(*) from (select user_id from orders where status <> 'cancelled' group by user_id having count(*) > 1) x),
    'by_status', (select coalesce(jsonb_object_agg(status, n), '{}'::jsonb) from (select status, count(*) n from orders group by status) s),
    'by_month', (select coalesce(jsonb_agg(jsonb_build_object('month', m, 'orders', n, 'revenue_cents', r) order by m), '[]'::jsonb) from (
        select to_char(created_at at time zone 'Africa/Cairo','YYYY-MM') m, count(*) filter (where status <> 'cancelled') n,
               coalesce(sum(total_cents) filter (where payment_status = 'paid' and status <> 'cancelled'),0) r
        from orders where created_at > now() - interval '12 months' group by 1) z),
    'best_sellers', (select coalesce(jsonb_agg(jsonb_build_object('sku', sku, 'name', name_en, 'qty', q, 'cents', c) order by q desc, sku), '[]'::jsonb) from (
        select i.sku, max(i.name_en) name_en, sum(i.quantity) q, sum(i.line_total_cents) c from order_items i join orders o on o.id = i.order_id
        where o.status <> 'cancelled' group by i.sku order by q desc, i.sku limit 10) b),
    'inventory', (select jsonb_build_object(
        'products', count(*) filter (where status <> 'archived'),
        'tracked', count(*) filter (where track_inventory and status <> 'archived'),
        'out_of_stock', count(*) filter (where track_inventory and stock_quantity = 0 and status <> 'archived'),
        'low_stock', count(*) filter (where track_inventory and stock_quantity > 0 and stock_quantity <= low_stock_threshold and status <> 'archived'),
        'units', coalesce(sum(stock_quantity) filter (where track_inventory and status <> 'archived'),0),
        'retail_value_cents', coalesce(sum(stock_quantity::bigint * price_cents) filter (where track_inventory and status <> 'archived'),0)) from products),
    'services_by_status', (select coalesce(jsonb_object_agg(status, n), '{}'::jsonb) from (select status, count(*) n from service_requests group by status) t)
  )
$$;
revoke all on function admin_analytics() from public, anon, authenticated;
grant execute on function admin_analytics() to service_role;

-- Products that need restocking (column-to-column comparison, which the REST filter API cannot express).
create or replace function low_stock_products(p_limit int default 100)
returns table (id uuid, sku text, name_en text, stock_quantity int, low_stock_threshold int, status product_status)
language sql stable security definer set search_path = public as $$
  select p.id, p.sku, p.name_en, p.stock_quantity, p.low_stock_threshold, p.status from products p
  where p.track_inventory and p.status <> 'archived' and p.stock_quantity <= p.low_stock_threshold
  order by p.stock_quantity, p.sku limit least(greatest(p_limit,1),500)
$$;
revoke all on function low_stock_products(int) from public, anon, authenticated;
grant execute on function low_stock_products(int) to service_role;
