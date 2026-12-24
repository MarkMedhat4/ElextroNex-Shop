-- Product Image Importer. ADDITIVE ONLY: no existing row or column is changed or removed.
create table if not exists import_batches (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 120),
  status text not null default 'scanning' check (status in ('scanning','review','uploading','completed')),
  total_files int not null default 0 check (total_files >= 0),
  config jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz
);

create table if not exists import_items (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references import_batches(id) on delete cascade,
  rel_path text not null,
  filename text not null,
  ext text not null default '',
  size_bytes bigint not null default 0,
  mime text,
  width int,
  height int,
  sha256 text check (sha256 is null or sha256 ~ '^[0-9a-f]{64}$'),
  phash text check (phash is null or phash ~ '^[0-9a-f]{16}$'),
  thumb text check (thumb is null or length(thumb) <= 60000),
  status text not null default 'pending' check (status in
    ('pending','processing','matched','needs_review','approved','uploading','imported','failed','rejected')),
  error text,
  group_key text not null default '',
  name_hint text not null default '',
  product_no int,
  sort_order int not null default 0 check (sort_order between 0 and 999),
  make_primary boolean not null default false,
  product_id uuid references products(id) on delete set null,
  confidence numeric(4,3) not null default 0,
  match_reason text,
  suggestions jsonb not null default '[]'::jsonb,
  duplicate_kind text check (duplicate_kind in ('exact','visual','existing')),
  duplicate_group int,
  storage_path text,
  image_id uuid references product_images(id) on delete set null,
  attempts int not null default 0,
  approved_at timestamptz,
  imported_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (batch_id, rel_path)
);
create index if not exists import_items_status_idx on import_items(batch_id, status);
create index if not exists import_items_path_idx on import_items(batch_id, group_key, sort_order, rel_path);
create index if not exists import_items_sha_idx on import_items(sha256);

alter table product_images add column if not exists phash text;
alter table product_images add column if not exists width int;
alter table product_images add column if not exists height int;
alter table product_images add column if not exists size_bytes bigint;
alter table product_images add column if not exists mime_type text;
alter table product_images add column if not exists original_filename text;
-- The same source image can only be attached once to a product.
create unique index if not exists product_images_product_sha_uq on product_images(product_id, sha256) where sha256 is not null;

drop trigger if exists import_batches_updated on import_batches;
create trigger import_batches_updated before update on import_batches for each row execute function set_updated_at();
drop trigger if exists import_items_updated on import_items;
create trigger import_items_updated before update on import_items for each row execute function set_updated_at();

-- No policies: only the server (service role), after checking the admin, can touch import data.
alter table import_batches enable row level security;
alter table import_items enable row level security;
revoke all on import_batches, import_items from anon, authenticated;

create or replace function import_batch_counts(p_batch uuid default null)
returns table (batch_id uuid, status text, duplicate boolean, approved boolean, n bigint)
language sql stable security invoker set search_path = public as $$
  select i.batch_id, i.status, i.duplicate_kind is not null, i.approved_at is not null, count(*)
  from import_items i where p_batch is null or i.batch_id = p_batch
  group by 1,2,3,4
$$;

-- Records one uploaded image. Transactional and idempotent: safe to call again after a network failure.
create or replace function commit_import_image(p_item uuid, p_path text, p_width int, p_height int, p_size bigint, p_mime text)
returns uuid language plpgsql security definer set search_path = public as $$
declare it import_items%rowtype; prod products%rowtype; img uuid; ord int;
begin
  select * into it from import_items where id = p_item for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if it.status = 'imported' then return it.image_id; end if;
  if it.approved_at is null or it.status not in ('approved','uploading','failed') then raise exception 'NOT_APPROVED'; end if;
  if it.product_id is null then raise exception 'NO_PRODUCT'; end if;
  select * into prod from products where id = it.product_id for update;  -- serialises per product
  if not found then raise exception 'NO_PRODUCT'; end if;

  select id into img from product_images
   where product_id = it.product_id and (sha256 = it.sha256 or storage_path = p_path) limit 1;
  if img is null then
    ord := it.sort_order;
    if exists (select 1 from product_images where product_id = it.product_id and sort_order = ord) then
      select coalesce(max(sort_order), -1) + 1 into ord from product_images where product_id = it.product_id;
    end if;
    insert into product_images(product_id, storage_path, sort_order, source_file, original_filename, sha256, phash, width, height, size_bytes, mime_type)
    values (it.product_id, p_path, ord, it.rel_path, it.filename, it.sha256, it.phash, p_width, p_height, p_size, p_mime)
    returning id into img;
  end if;
  -- An existing primary image is only replaced when the admin asked for it.
  update products set main_image_path = (select storage_path from product_images where id = img)
   where id = it.product_id and (main_image_path is null or it.make_primary);
  update import_items set status = 'imported', image_id = img, storage_path = p_path, imported_at = now(), error = null, thumb = null
   where id = p_item;
  return img;
end $$;
revoke all on function commit_import_image(uuid, text, int, int, bigint, text) from public, anon, authenticated;
grant execute on function commit_import_image(uuid, text, int, int, bigint, text) to service_role;
revoke all on function import_batch_counts(uuid) from public, anon, authenticated;
grant execute on function import_batch_counts(uuid) to service_role;
grant select, insert, update, delete on import_batches, import_items to service_role;
