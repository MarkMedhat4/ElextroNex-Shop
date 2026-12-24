-- Importer: approval gate, idempotent commit, primary-image protection, access control.
\set ON_ERROR_STOP on
reset role;
select id as pid from products order by sku limit 1 \gset
select set_config('enx.pid', :'pid', false);
insert into import_batches(id,name) values ('cccccccc-0000-0000-0000-000000000001','t');
insert into import_items(id,batch_id,rel_path,filename,sha256,product_id,status,make_primary) values
 ('dddddddd-0000-0000-0000-000000000001','cccccccc-0000-0000-0000-000000000001','a.jpg','a.jpg',repeat('a',64),:'pid','matched',false),
 ('dddddddd-0000-0000-0000-000000000002','cccccccc-0000-0000-0000-000000000001','b.jpg','b.jpg',repeat('b',64),:'pid','approved',false),
 ('dddddddd-0000-0000-0000-000000000003','cccccccc-0000-0000-0000-000000000001','a-copy.jpg','a-copy.jpg',repeat('b',64),:'pid','approved',false);
do $$ begin
  begin perform commit_import_image('dddddddd-0000-0000-0000-000000000001','p/a.webp',1,1,1,'image/webp'); raise exception 'should fail';
  exception when others then perform t_assert(sqlerrm = 'NOT_APPROVED', 'unapproved item cannot be committed: '||sqlerrm); end;
end $$;
update import_items set approved_at = now() where status = 'approved';
select commit_import_image('dddddddd-0000-0000-0000-000000000002','p/b.webp',10,10,5,'image/webp');
select commit_import_image('dddddddd-0000-0000-0000-000000000002','p/b.webp',10,10,5,'image/webp');
select commit_import_image('dddddddd-0000-0000-0000-000000000003','p/b.webp',10,10,5,'image/webp');
select t_assert((select count(*) from product_images where product_id = current_setting('enx.pid')::uuid) = 1, 'retries and duplicate source files create one record');
select t_assert((select main_image_path from products where id = current_setting('enx.pid')::uuid) = 'p/b.webp', 'first image becomes primary');
update import_items set status='approved', approved_at=now() where id='dddddddd-0000-0000-0000-000000000001';
select commit_import_image('dddddddd-0000-0000-0000-000000000001','p/a.webp',10,10,5,'image/webp');
select t_assert((select main_image_path from products where id = current_setting('enx.pid')::uuid) = 'p/b.webp', 'existing primary is kept');
select t_assert((select count(distinct sort_order) from product_images where product_id = current_setting('enx.pid')::uuid) = 2, 'sort order stays unique');
set role anon;
do $$ begin
  perform t_assert((select count(*) from import_items) = 0, 'RLS hides import rows even if table privileges are granted');
  begin perform commit_import_image('dddddddd-0000-0000-0000-000000000001','x',1,1,1,'x'); raise exception 'should fail'; exception when insufficient_privilege then null; end;
end $$;
reset role;
select 'IMPORT TESTS PASSED';
