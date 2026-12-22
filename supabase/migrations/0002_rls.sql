-- Row Level Security: deny by default. Customers read their own data; all WRITES go through
-- server actions that validate + authorize and then use the service role (which bypasses RLS).
alter table profiles enable row level security;
alter table admin_users enable row level security;
alter table categories enable row level security;
alter table products enable row level security;
alter table product_images enable row level security;
alter table product_price_history enable row level security;
alter table customer_addresses enable row level security;
alter table shipping_settings enable row level security;
alter table site_settings enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;
alter table payments enable row level security;
alter table payment_proofs enable row level security;
alter table buy_requests enable row level security;
alter table sell_requests enable row level security;
alter table favorites enable row level security;
alter table audit_logs enable row level security;
alter table rate_limits enable row level security;

-- Public catalog (only published data)
create policy categories_public_read on categories for select using (is_active);
create policy products_public_read on products for select using (status = 'active' and price_cents is not null);
create policy product_images_public_read on product_images for select
  using (exists (select 1 from products p where p.id = product_id and p.status = 'active' and p.price_cents is not null));
create policy shipping_public_read on shipping_settings for select using (true);
create policy site_settings_public_read on site_settings for select using (key like 'public.%');

-- Own data
create policy profiles_self_read on profiles for select using (id = auth.uid());
create policy profiles_self_update on profiles for update using (id = auth.uid()) with check (id = auth.uid());
create policy addresses_self_all on customer_addresses for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy favorites_self_all on favorites for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy orders_self_read on orders for select using (user_id = auth.uid());
create policy order_items_self_read on order_items for select using (exists (select 1 from orders o where o.id = order_id and o.user_id = auth.uid()));
create policy payments_self_read on payments for select using (exists (select 1 from orders o where o.id = order_id and o.user_id = auth.uid()));
create policy proofs_self_read on payment_proofs for select using (exists (select 1 from orders o where o.id = order_id and o.user_id = auth.uid()));
create policy buy_self_read on buy_requests for select using (user_id = auth.uid());
create policy sell_self_read on sell_requests for select using (user_id = auth.uid());
-- admin_users, audit_logs, product_price_history, rate_limits: no policies => no access except service role.
