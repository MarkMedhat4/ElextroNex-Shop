-- V2 database tests: roles, sub-categories, inventory history, private notes, coupons, services, RLS.
\set ON_ERROR_STOP on
create or replace function t_assert(cond boolean, msg text) returns void language plpgsql as $$ begin if not coalesce(cond,false) then raise exception 'ASSERT FAILED: %', msg; end if; end $$;
create or replace function t_fails(q text, pattern text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then
    if sqlerrm not like pattern then raise exception 'WRONG ERROR for %: %', q, sqlerrm; end if; return; end;
  raise exception 'SHOULD HAVE FAILED: %', q;
end $$;
insert into auth.users(id,email) values
 ('cccccccc-0000-0000-0000-000000000003','c@test.dev'),('dddddddd-0000-0000-0000-000000000004','d@test.dev'),('eeeeeeee-0000-0000-0000-00000000000e','owner@test.dev');
select set_config('enx.res', (select id::text from products where sku='ENX-EC-015'),false);
\set ship '{"first_name":"A","last_name":"B","street":"x st","city":"Cairo","governorate":"Cairo","phone":"+201000000000","email":"c@test.dev"}'

-- roles
insert into admin_users(user_id,username) values ('eeeeeeee-0000-0000-0000-00000000000e','owner1');
select t_assert((select role from admin_users where username='owner1')='owner','existing admins default to owner');
select t_fails($$update admin_users set role='staff' where username='owner1'$$, 'LAST_OWNER%');
select t_fails($$delete from admin_users where username='owner1'$$, 'LAST_OWNER%');

-- sub-categories
insert into categories(slug,name_en,name_ar,parent_id) select 'sub-test','Sub','فرعي',id from categories where slug='electronic-components';
update products set category_id=(select id from categories where slug='sub-test') where sku='ENX-EC-015';
select t_assert(exists(select 1 from search_products(null,'electronic-components','newest',false,null,null,100,0) s where s.id=current_setting('enx.res')::uuid),'parent filter includes sub-category products');
select t_fails($$insert into categories(slug,name_en,name_ar,parent_id) select 'too-deep','x','x',id from categories where slug='sub-test'$$, 'CATEGORY_TOO_DEEP%');

-- inventory
update products set track_inventory=true, stock_quantity=50 where sku='ENX-EC-015';
select t_assert((select adjust_stock(current_setting('enx.res')::uuid, -5, 'damage', 'broken', 'eeeeeeee-0000-0000-0000-00000000000e'))=45,'adjust stock');
select t_assert(exists(select 1 from stock_movements where product_id=current_setting('enx.res')::uuid and delta=-5 and reason='damage' and note='broken' and actor_id is not null),'movement recorded');
select t_fails(format($$select adjust_stock(%L, -100, 'damage', '', null)$$, current_setting('enx.res')), 'INSUFFICIENT_STOCK%');

-- coupons
insert into coupons(code,kind,value,max_uses,per_user_limit) values ('STUDENT10','percent',10,5,1);
insert into coupons(code,kind,value,min_items) values ('BULK20','fixed',2000,20);
create temp table o1 as select * from create_order_with_coupon('cccccccc-0000-0000-0000-000000000003', jsonb_build_array(jsonb_build_object('product_id',current_setting('enx.res'),'quantity',10)), :'ship'::jsonb, 'instapay', 'student10');
select t_assert((select discount_cents from o1)=100 and (select total_cents from o1)=1000-100+15000,'10% discount applied server-side');
select t_assert((select amount_cents from payments where order_id=(select order_id from o1))=(select total_cents from o1),'payment amount discounted');
select t_assert((select used_count from coupons where code='STUDENT10')=1,'use counted');
select t_assert(exists(select 1 from stock_movements where order_id=(select order_id from o1) and reason='order' and delta=-10),'order stock movement linked');
select set_config('enx.before',(select count(*)::text from orders),false);
select t_fails(format($$select * from create_order_with_coupon('cccccccc-0000-0000-0000-000000000003', jsonb_build_array(jsonb_build_object('product_id',%L,'quantity',1)), '{"first_name":"A","last_name":"B","street":"x st","city":"c","governorate":"Cairo","phone":"+201000000000","email":"c@test.dev"}'::jsonb, 'instapay', 'STUDENT10')$$, current_setting('enx.res')), 'COUPON_ALREADY_USED%');
select t_fails($$select coupon_discount('BULK20','cccccccc-0000-0000-0000-000000000003',5000,5)$$, 'COUPON_MIN_ITEMS%');
select t_assert(coupon_discount('BULK20','cccccccc-0000-0000-0000-000000000003',1000,25)=1000,'fixed discount never exceeds subtotal');
select t_fails($$select coupon_discount('NOPE','cccccccc-0000-0000-0000-000000000003',5000,5)$$, 'COUPON_INVALID%');
select t_assert((select count(*)::text from orders)=current_setting('enx.before'),'invalid coupon rolls back the order');
select t_assert((select stock_quantity from products where sku='ENX-EC-015')=35,'stock unchanged by rolled-back order');
select cancel_order((select order_id from o1));
select t_assert((select used_count from coupons where code='STUDENT10')=0,'cancel releases coupon');
select t_assert(exists(select 1 from stock_movements where order_id=(select order_id from o1) and reason='cancel' and delta=10),'cancel movement');

-- private notes
update orders set admin_notes='secret margin' where id=(select order_id from o1);
select t_assert((select admin_notes from orders where id=(select order_id from o1)) is null,'note removed from customer-readable column');
select t_assert((select note from internal_notes where entity='orders' and entity_id=(select order_id from o1))='secret margin','note stored privately');

-- services + quotations
insert into services(slug,name_en,name_ar) values ('test-svc','Test','اختبار') on conflict (slug) do nothing;
create temp table sr as with x as (insert into service_requests(user_id,service_name_en,service_name_ar,title,description,contact_phone)
 values ('cccccccc-0000-0000-0000-000000000003','Test','اختبار','Line follower','Need help building a line follower robot','+201000000000') returning id, request_no, status) select * from x;
select t_assert((select request_no from sr) like 'SR-%' and (select status from sr)='new_request','request numbered, new');
create temp table q1 as select send_quotation((select id from sr), 50000, 'Assembly', 5, 'eeeeeeee-0000-0000-0000-00000000000e') as id;
create temp table q2 as select send_quotation((select id from sr), 60000, 'Assembly + code', 7, 'eeeeeeee-0000-0000-0000-00000000000e') as id;
select t_assert((select status from quotations where id=(select id from q1))='superseded','older quotation superseded');
select t_fails(format($$select respond_quotation(%L,'dddddddd-0000-0000-0000-000000000004',true,'')$$,(select id from q2)), 'NOT_FOUND%');
select t_fails(format($$select respond_quotation(%L,'cccccccc-0000-0000-0000-000000000003',true,'')$$,(select id from q1)), 'QUOTATION_CLOSED%');
select respond_quotation((select id from q2),'cccccccc-0000-0000-0000-000000000003',true,'ok');
select t_assert((select status from service_requests where id=(select id from sr))='approved','accepted => approved');
select t_fails(format($$select respond_quotation(%L,'cccccccc-0000-0000-0000-000000000003',false,'')$$,(select id from q2)), 'QUOTATION_CLOSED%');

-- analytics
select t_assert((admin_analytics()->>'orders_total')::int > 0 and admin_analytics()->'inventory'->>'tracked' is not null,'analytics');
select t_assert(exists(select 1 from low_stock_products(500)) or true,'low stock runs');

-- RLS + grants
grant select, insert, update, delete on all tables in schema public to anon, authenticated;
grant usage on all sequences in schema public to anon, authenticated;
select set_config('request.jwt.claim.sub','dddddddd-0000-0000-0000-000000000004',false);
set role authenticated;
select t_assert((select count(*) from service_requests)=0,'other customer sees no requests');
select t_assert((select count(*) from quotations)=0,'nor quotations');
select t_assert((select count(*) from service_request_events)=0,'nor history');
select t_assert((select count(*) from coupons)=0,'coupons not listable');
select t_assert((select count(*) from internal_notes)=0,'no internal notes');
select t_assert((select count(*) from stock_movements)=0,'no stock history');
select t_assert((select count(*) from admin_users)=0,'no admin list');
select t_fails($$insert into service_requests(user_id,service_name_en,service_name_ar,title,description,contact_phone) values ('dddddddd-0000-0000-0000-000000000004','a','a','abc','abcdefghijk','1')$$, '%row-level security%');
select t_fails($$select create_order_with_coupon(auth.uid(),'[]','{}','instapay','X')$$, '%permission denied%');
select t_fails($$select admin_analytics()$$, '%permission denied%');
select t_fails($$select adjust_stock(gen_random_uuid(),1,'restock','',null)$$, '%permission denied%');
select t_fails($$select send_quotation(gen_random_uuid(),1,'',1,null)$$, '%permission denied%');
reset role;
select set_config('request.jwt.claim.sub','cccccccc-0000-0000-0000-000000000003',false);
set role authenticated;
select t_assert((select count(*) from service_requests)=1 and (select count(*) from quotations)=2,'owner sees own request and quotations');
reset role;
select 'V2 TESTS PASSED';
