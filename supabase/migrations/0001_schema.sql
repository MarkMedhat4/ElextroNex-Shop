-- ElectroNex schema. All money is integer piastres.
create extension if not exists pgcrypto;
create extension if not exists pg_trgm;

create type order_status as enum ('pending','confirmed','processing','shipped','delivered','cancelled');
create type payment_status as enum ('unpaid','pending_verification','paid','rejected','refunded');
create type payment_method as enum ('instapay','orange_cash');
create type product_status as enum ('draft','active','archived');
create type request_status as enum ('new','in_review','approved','rejected','closed');
create type extra_shipping_status as enum ('none','proposed','accepted','declined');

create or replace function set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text,
  preferred_lang text not null default 'en' check (preferred_lang in ('en','ar')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  created_at timestamptz not null default now()
);

create table categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name_en text not null,
  name_ar text not null,
  description_en text,
  description_ar text,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table products (
  id uuid primary key default gen_random_uuid(),
  sku text not null unique,
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  category_id uuid references categories(id) on delete set null,
  name_en text not null,
  name_ar text not null default '',
  description_en text,
  description_ar text,
  price_cents integer check (price_cents is null or price_cents >= 0),
  unit text not null default 'piece' check (unit in ('piece','pack','wire','meter','set')),
  pack_size int check (pack_size is null or pack_size > 0),
  min_qty int not null default 1 check (min_qty >= 1),
  qty_step int not null default 1 check (qty_step >= 1),
  stock_quantity int not null default 0 check (stock_quantity >= 0),
  -- When false, availability is NOT enforced (stock numbers not yet entered by the owner).
  track_inventory boolean not null default true,
  status product_status not null default 'draft',
  specs jsonb not null default '{}'::jsonb,
  main_image_path text,
  is_featured boolean not null default false,
  sold_count int not null default 0,
  needs_review boolean not null default false,
  source_ref text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- A product can only be published with an approved price.
  constraint active_requires_price check (status <> 'active' or price_cents is not null)
);
create index products_category_idx on products(category_id);
create index products_status_idx on products(status);
create index products_name_en_trgm on products using gin (name_en gin_trgm_ops);
create index products_name_ar_trgm on products using gin (name_ar gin_trgm_ops);
create index products_sku_trgm on products using gin (sku gin_trgm_ops);

create table product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  storage_path text not null,
  sort_order int not null default 0,
  source_file text,
  sha256 text,
  is_duplicate_of uuid references product_images(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (product_id, storage_path)
);
create index product_images_product_idx on product_images(product_id, sort_order);
create index product_images_sha_idx on product_images(sha256);

create table product_price_history (
  id bigint generated always as identity primary key,
  product_id uuid not null references products(id) on delete cascade,
  old_cents integer,
  new_cents integer,
  changed_by uuid references auth.users(id) on delete set null,
  changed_at timestamptz not null default now()
);

create table customer_addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  label text not null default 'Home',
  first_name text not null, last_name text not null,
  company text, country text not null default 'Egypt',
  street text not null, apartment text, city text not null, governorate text not null, phone text not null,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);
create index addresses_user_idx on customer_addresses(user_id);

create table shipping_settings (
  id int primary key default 1 check (id = 1),
  standard_fee_cents int not null default 15000 check (standard_fee_cents >= 0),
  free_governorates text[] not null default array['Aswan','أسوان'],
  carrier_label text not null default 'Aramex checkpoint delivery',
  updated_at timestamptz not null default now()
);
insert into shipping_settings default values;

create table site_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

create sequence order_no_seq start 1001;
create table orders (
  id uuid primary key default gen_random_uuid(),
  order_no text not null unique,
  user_id uuid not null references auth.users(id) on delete restrict,
  status order_status not null default 'pending',
  payment_status payment_status not null default 'unpaid',
  payment_method payment_method not null,
  first_name text not null, last_name text not null, company text,
  country text not null default 'Egypt', street text not null, apartment text,
  city text not null, governorate text not null, phone text not null, email text not null,
  customer_notes text, admin_notes text,
  subtotal_cents int not null check (subtotal_cents >= 0),
  discount_cents int not null default 0 check (discount_cents >= 0),
  shipping_cents int not null default 0 check (shipping_cents >= 0),
  extra_shipping_cents int not null default 0 check (extra_shipping_cents >= 0),
  extra_shipping_status extra_shipping_status not null default 'none',
  total_cents int not null check (total_cents >= 0),
  tracking_number text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orders_user_idx on orders(user_id, created_at desc);
create index orders_status_idx on orders(status, payment_status);

create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  product_id uuid references products(id) on delete set null,
  -- Snapshots so historical invoices never change when products change.
  sku text not null, name_en text not null, name_ar text not null,
  unit text not null,
  unit_price_cents int not null check (unit_price_cents >= 0),
  quantity int not null check (quantity > 0),
  line_total_cents int not null check (line_total_cents >= 0)
);
create index order_items_order_idx on order_items(order_id);

create table payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references orders(id) on delete cascade,
  method payment_method not null,
  amount_cents int not null,
  status payment_status not null default 'unpaid',
  rejection_reason text,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table payment_proofs (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  payment_id uuid not null references payments(id) on delete cascade,
  storage_path text not null unique,
  mime_type text not null, size_bytes int not null,
  uploaded_by uuid not null references auth.users(id) on delete cascade,
  uploaded_at timestamptz not null default now()
);
create index proofs_order_idx on payment_proofs(order_id);

create table buy_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  product_name text not null, quantity int not null check (quantity > 0), description text,
  contact text not null, university text, image_path text,
  status request_status not null default 'new', admin_notes text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table sell_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  product_name text not null, description text, quantity int not null check (quantity > 0),
  asking_price_cents int check (asking_price_cents is null or asking_price_cents >= 0),
  contact text not null, image_paths text[] not null default '{}',
  status request_status not null default 'new', admin_notes text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

create table audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null, entity text not null, entity_id text,
  meta jsonb not null default '{}'::jsonb, ip text,
  created_at timestamptz not null default now()
);
create index audit_created_idx on audit_logs(created_at desc);

create table rate_limits (
  key text primary key, hits int not null default 0, window_start timestamptz not null default now()
);

-- updated_at triggers
do $$ declare t text; begin
  foreach t in array array['profiles','categories','products','orders','payments','buy_requests','sell_requests','shipping_settings','site_settings'] loop
    execute format('create trigger %I_updated before update on %I for each row execute function set_updated_at()', t, t);
  end loop; end $$;

-- price history
create or replace function log_price_change() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.price_cents is distinct from old.price_cents then
    insert into product_price_history(product_id, old_cents, new_cents, changed_by)
    values (new.id, case when tg_op = 'UPDATE' then old.price_cents end, new.price_cents, auth.uid());
  end if;
  return new;
end $$;
create trigger products_price_history after insert or update on products for each row execute function log_price_change();

-- profile auto-creation on signup
create or replace function handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles(id, full_name, phone) values (new.id, coalesce(new.raw_user_meta_data->>'full_name',''), new.raw_user_meta_data->>'phone')
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();
