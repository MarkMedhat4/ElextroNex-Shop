-- Database tests: transactional orders, price snapshots, stock, RLS, search. Run after migrations + seed.
\set ON_ERROR_STOP on
create or replace function t_assert(cond boolean, msg text) returns void language plpgsql as $$ begin if not coalesce(cond,false) then raise exception 'ASSERT FAILED: %', msg; end if; end $$;

insert into auth.users(id,email) values ('aaaaaaaa-0000-0000-0000-000000000001','a@test.dev'),('bbbbbbbb-0000-0000-0000-000000000002','b@test.dev');
\set ship_cairo '{"first_name":"Ali","last_name":"Hassan","street":"1 Test St","city":"Cairo","governorate":"Cairo","phone":"+201000000000","email":"a@test.dev"}'
\set ship_aswan '{"first_name":"Ali","last_name":"Hassan","street":"1 Test St","city":"Aswan","governorate":"Aswan","phone":"+201000000000","email":"a@test.dev"}'

-- 1. Server-side pricing + shipping (Cairo 150 EGP)
select set_config('enx.esp', (select id::text from products where sku='ENX-MB-001'),false), set_config('enx.res', (select id::text from products where sku='ENX-EC-015'),false) \gset
create temp table res1 as select * from create_order('aaaaaaaa-0000-0000-0000-000000000001', jsonb_build_array(jsonb_build_object('product_id', current_setting('enx.esp'),'quantity',2), jsonb_build_object('product_id', current_setting('enx.res'),'quantity',3)), :'ship_cairo'::jsonb, 'instapay');
select t_assert((select total_cents from res1) = 2*30000 + 3*100 + 15000, 'Cairo total = 2xESP32 + 3xresistor pack + 150 EGP shipping');
select t_assert((select subtotal_cents from orders where order_no=(select order_no from res1)) = 60300, 'subtotal 603 EGP');
select t_assert((select amount_cents from payments where order_id=(select order_id from res1)) = 75300, 'payment row amount matches');
select t_assert((select payment_status from orders where id=(select order_id from res1)) = 'unpaid', 'new order starts unpaid (never auto-approved)');

-- 2. Aswan free delivery
create temp table res2 as select * from create_order('aaaaaaaa-0000-0000-0000-000000000001', jsonb_build_array(jsonb_build_object('product_id', current_setting('enx.esp'),'quantity',1)), :'ship_aswan'::jsonb, 'orange_cash');
select t_assert((select total_cents from res2) = 30000, 'Aswan shipping is free');

-- 3. Price snapshot: later price change does not alter past order items
update products set price_cents = 99900 where sku='ENX-MB-001';
select t_assert((select unit_price_cents from order_items where order_id=(select order_id from res1) and sku='ENX-MB-001') = 30000, 'snapshot keeps historical price');
update products set price_cents = 30000 where sku='ENX-MB-001';
select t_assert((select count(*) from product_price_history where product_id = current_setting('enx.esp')::uuid) >= 3, 'price history recorded');

-- 4. Stock enforcement + rollback
update products set track_inventory = true, stock_quantity = 1 where sku='ENX-MB-001';
do $$ declare before_n int; begin
  select count(*) into before_n from orders;
  begin perform create_order('aaaaaaaa-0000-0000-0000-000000000001', jsonb_build_array(jsonb_build_object('product_id', current_setting('enx.res'),'quantity',1), jsonb_build_object('product_id', current_setting('enx.esp'),'quantity',2)), '{"first_name":"A","last_name":"B","street":"x st","city":"c","governorate":"Cairo","phone":"+201000000000","email":"a@test.dev"}'::jsonb, 'instapay');
    raise exception 'should have failed';
  exception when others then if sqlerrm not like 'OUT_OF_STOCK%' then raise; end if; end;
  perform t_assert((select count(*) from orders) = before_n, 'failed order leaves no partial rows');
  perform t_assert((select sold_count from products where sku='ENX-EC-015') = 3, 'sold_count of earlier line not changed by failed order');
end $$;
select t_assert((select stock_quantity from products where sku='ENX-MB-001') = 1, 'stock unchanged after failed order');

-- 5. Successful tracked order decrements stock; cancel restores it
create temp table res3 as select * from create_order('aaaaaaaa-0000-0000-0000-000000000001', jsonb_build_array(jsonb_build_object('product_id', current_setting('enx.esp'),'quantity',1)), :'ship_cairo'::jsonb, 'instapay');
select t_assert((select stock_quantity from products where sku='ENX-MB-001') = 0, 'stock decremented');
select cancel_order((select order_id from res3));
select t_assert((select stock_quantity from products where sku='ENX-MB-001') = 1, 'cancel restores stock');
select t_assert((select status from orders where id=(select order_id from res3)) = 'cancelled', 'status cancelled');

-- 6. Draft / unpriced product cannot be ordered; invalid qty rejected
do $$ begin
  begin perform create_order('aaaaaaaa-0000-0000-0000-000000000001', jsonb_build_array(jsonb_build_object('product_id',(select id::text from products where status='draft' limit 1),'quantity',1)), '{"first_name":"A","last_name":"B","street":"x st","city":"c","governorate":"Cairo","phone":"+201000000000","email":"a@test.dev"}'::jsonb,'instapay'); raise exception 'should fail';
  exception when others then perform t_assert(sqlerrm like 'PRODUCT_UNAVAILABLE%', 'draft product blocked: '||sqlerrm); end;
  begin perform create_order('aaaaaaaa-0000-0000-0000-000000000001', jsonb_build_array(jsonb_build_object('product_id', current_setting('enx.res'),'quantity',-5)), '{"first_name":"A","last_name":"B","street":"x st","city":"c","governorate":"Cairo","phone":"+201000000000","email":"a@test.dev"}'::jsonb,'instapay'); raise exception 'should fail';
  exception when others then perform t_assert(sqlerrm like 'INVALID_QTY%', 'negative qty blocked: '||sqlerrm); end;
  begin update products set status='active', price_cents=null where status='draft'; raise exception 'should fail';
  exception when check_violation then null; end;
end $$;

-- 7. RLS
grant select on all tables in schema public to anon, authenticated;
set role anon;
select t_assert((select count(*) from products) = 76, 'anon sees only the 76 published products (draft hidden)');
select t_assert((select count(*) from orders) = 0, 'anon cannot read orders');
select t_assert((select count(*) from audit_logs) = 0, 'anon cannot read audit logs');
select t_assert((select count(*) from admin_users) = 0, 'anon cannot read admin_users');
do $$ begin begin perform create_order('aaaaaaaa-0000-0000-0000-000000000001','[]'::jsonb,'{}'::jsonb,'instapay'); raise exception 'should be denied'; exception when insufficient_privilege then null; end; end $$;
reset role;
set role authenticated; select set_config('request.jwt.claim.sub','aaaaaaaa-0000-0000-0000-000000000001',false);
select t_assert((select count(*) from orders) = 3, 'user A sees only own 3 orders');
select t_assert((select count(*) from order_items) >= 3, 'user A sees own order items');
select t_assert((select count(*) from audit_logs) = 0, 'user cannot read audit logs');
do $$ begin begin update orders set payment_status='paid'; raise exception 'should not update'; exception when insufficient_privilege then null; end; end $$;
reset role; set role authenticated; select set_config('request.jwt.claim.sub','bbbbbbbb-0000-0000-0000-000000000002',false);
select t_assert((select count(*) from orders) = 0, 'user B cannot see user A orders');
select t_assert((select count(*) from order_items) = 0, 'user B cannot see user A items');
select t_assert((select count(*) from payments) = 0, 'user B cannot see user A payments');
reset role;
-- authenticated users cannot approve their own payment: no UPDATE grant/policy
set role authenticated; select set_config('request.jwt.claim.sub','aaaaaaaa-0000-0000-0000-000000000001',false);
do $$ declare n int; begin update payments set status='paid'; get diagnostics n = row_count; perform t_assert(n=0, 'customer cannot update payments'); exception when insufficient_privilege then null; end $$;
reset role;

-- 8. Search (EN, AR, SKU, category), pagination counts
select t_assert((select count(*) from search_products('esp32')) = 1, 'EN search esp32');
select t_assert((select count(*) from search_products('أردوينو')) = 1, 'AR search أردوينو');
select t_assert((select count(*) from search_products('ENX-MB-002')) = 1, 'SKU search');
select t_assert((select count(*) from search_products('Sensors')) >= 14, 'category-name search');
select t_assert((select count(*) from search_products('100%')) = 0, 'LIKE wildcard in input is escaped');
select t_assert((select count(*) from search_products(null,'sensors')) = 14, 'category filter = 14 sensors');
select t_assert((select total_count from search_products(null,null,'price_asc',false,null,null,5,0) limit 1) = 76, 'total_count with pagination');
select t_assert((select price_cents from products p join search_products(null,null,'price_desc',false,null,null,1,0) s on s.id=p.id) = 300000, 'price_desc first = Tiva C 3000 EGP');

-- 9. Approved prices spot-check (integer piastres, package vs unit)
select t_assert((select price_cents from products where sku='ENX-EC-015')=100 and (select unit from products where sku='ENX-EC-015')='pack' and (select pack_size from products where sku='ENX-EC-015')=10, 'resistor = 1 EGP per pack of 10');
select t_assert((select price_cents from products where name_en='PHR-2 JST-PH Connector with Cable')=375, '3.75 EGP stored as 375 piastres');
select t_assert((select count(*) from products where unit='wire' and price_cents=100)=9, '9 jumper wire SKUs at 1 EGP per wire');
select t_assert((select status from products where name_en='M3 Screw + Nut (10 Pieces)')='draft' and (select price_cents from products where name_en='M3 Screw + Nut (10 Pieces)') is null, 'M3 screw stays draft with no price');
select 'ALL DB TESTS PASSED' as result;
