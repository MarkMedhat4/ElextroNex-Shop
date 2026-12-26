-- ElectroNex V2: engineering services, service requests, attachments and quotations. Additive; safe to run again.
create table if not exists services (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name_en text not null, name_ar text not null,
  summary_en text not null default '', summary_ar text not null default '',
  description_en text not null default '', description_ar text not null default '',
  features_en text[] not null default '{}', features_ar text[] not null default '{}',
  starting_price_cents int check (starting_price_cents is null or starting_price_cents >= 0),
  icon text not null default 'wrench',
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Statuses are data, so labels can be edited without a code change.
create table if not exists service_statuses (
  code text primary key check (code ~ '^[a-z_]+$'),
  label_en text not null, label_ar text not null,
  sort_order int not null default 0,
  is_final boolean not null default false
);
insert into service_statuses(code,label_en,label_ar,sort_order,is_final) values
  ('new_request','New Request','طلب جديد',1,false),
  ('under_review','Under Review','قيد المراجعة',2,false),
  ('waiting_for_customer','Waiting for Customer Information','بانتظار معلومات من العميل',3,false),
  ('quotation_sent','Quotation Sent','تم إرسال عرض السعر',4,false),
  ('awaiting_approval','Awaiting Approval','بانتظار الموافقة',5,false),
  ('approved','Approved','تمت الموافقة',6,false),
  ('in_progress','In Progress','قيد التنفيذ',7,false),
  ('testing','Testing','قيد الاختبار',8,false),
  ('completed','Completed','مكتمل',9,false),
  ('delivered','Delivered','تم التسليم',10,true),
  ('cancelled','Cancelled','ملغي',11,true)
on conflict (code) do nothing;

create sequence if not exists service_request_no_seq start 1001;
create table if not exists service_requests (
  id uuid primary key default gen_random_uuid(),
  request_no text not null unique default ('SR-' || to_char(now() at time zone 'Africa/Cairo','YYYY') || '-' || lpad(nextval('service_request_no_seq')::text, 6, '0')),
  user_id uuid not null references auth.users(id) on delete cascade,
  service_id uuid references services(id) on delete set null,
  service_name_en text not null,  -- snapshot
  service_name_ar text not null,
  title text not null check (length(title) between 3 and 160),
  description text not null check (length(description) between 10 and 4000),
  budget_cents int check (budget_cents is null or budget_cents >= 0),
  contact_phone text not null,
  preferred_contact text not null default 'whatsapp' check (preferred_contact in ('whatsapp','phone','email')),
  status text not null default 'new_request' references service_statuses(code),
  estimated_completion date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists service_requests_user_idx on service_requests(user_id, created_at desc);
create index if not exists service_requests_status_idx on service_requests(status);

create table if not exists service_attachments (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references service_requests(id) on delete cascade,
  storage_path text not null unique,
  original_name text not null,
  mime_type text not null check (mime_type in ('image/jpeg','image/png','image/webp','application/pdf')),
  size_bytes int not null check (size_bytes > 0),
  uploaded_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists service_attachments_request_idx on service_attachments(request_id);

create table if not exists quotations (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references service_requests(id) on delete cascade,
  amount_cents int not null check (amount_cents > 0),
  details text not null default '',
  estimated_days int check (estimated_days is null or estimated_days between 1 and 3650),
  status text not null default 'sent' check (status in ('sent','accepted','rejected','superseded')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  response_note text
);
create index if not exists quotations_request_idx on quotations(request_id, created_at desc);
create unique index if not exists quotations_one_open on quotations(request_id) where status = 'sent';

-- Customer-visible history.
create table if not exists service_request_events (
  id bigint generated always as identity primary key,
  request_id uuid not null references service_requests(id) on delete cascade,
  status text references service_statuses(code),
  message text,
  from_admin boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists service_events_request_idx on service_request_events(request_id, created_at);

do $$ declare t text; begin
  foreach t in array array['services','service_requests'] loop
    execute format('drop trigger if exists %I_updated on %I', t, t);
    execute format('create trigger %I_updated before update on %I for each row execute function set_updated_at()', t, t);
  end loop; end $$;

alter table services enable row level security;
alter table service_statuses enable row level security;
alter table service_requests enable row level security;
alter table service_attachments enable row level security;
alter table quotations enable row level security;
alter table service_request_events enable row level security;

drop policy if exists services_public_read on services;
create policy services_public_read on services for select using (is_active);
drop policy if exists service_statuses_public_read on service_statuses;
create policy service_statuses_public_read on service_statuses for select using (true);
drop policy if exists service_requests_self_read on service_requests;
create policy service_requests_self_read on service_requests for select using (user_id = auth.uid());
drop policy if exists service_attachments_self_read on service_attachments;
create policy service_attachments_self_read on service_attachments for select using (exists (select 1 from service_requests r where r.id = request_id and r.user_id = auth.uid()));
drop policy if exists quotations_self_read on quotations;
create policy quotations_self_read on quotations for select using (exists (select 1 from service_requests r where r.id = request_id and r.user_id = auth.uid()));
drop policy if exists service_events_self_read on service_request_events;
create policy service_events_self_read on service_request_events for select using (exists (select 1 from service_requests r where r.id = request_id and r.user_id = auth.uid()));

-- The five services (editable afterwards in Admin → Services). Only Assembly & Installation has a published starting price.
insert into services(slug,icon,starting_price_cents,name_en,name_ar,summary_en,summary_ar,description_en,description_ar,features_en,features_ar,sort_order) values
  ('electronic-components-supply','boxes',null,'Electronic Components Supply','توريد المكونات الإلكترونية','Components, boards, sensors, modules and custom kits at competitive prices.','مكوّنات ولوحات وحساسات ووحدات ومجموعات مخصّصة بأسعار تنافسية.','We supply electronic components to individuals, students, project teams and businesses. Send us your component list and we will source and pack it for you.','نوفّر المكوّنات الإلكترونية للأفراد والطلاب وفرق المشاريع والشركات. أرسل لنا قائمة المكوّنات وسنوفّرها ونجهّزها لك.',array['Electronic components at competitive prices','Development boards','Sensors and modules','Controllers and integrated circuits','Custom component kits','Component sourcing for students, teams and businesses'],array['مكوّنات إلكترونية بأسعار تنافسية','لوحات التطوير','الحساسات والوحدات','المتحكمات والدوائر المتكاملة','مجموعات مكوّنات مخصّصة','توفير المكوّنات للطلاب والفرق والشركات'],1),
  ('assembly-installation','wrench',50000,'Assembly & Installation','التجميع والتركيب','Electronic assembly, wiring, installation and testing of your project.','تجميع إلكتروني وتوصيل وتركيب واختبار لمشروعك.','We assemble and wire your electronic project, install systems, and connect and test them. The final price depends on the complexity of the work and is confirmed in a quotation before we start.','نقوم بتجميع وتوصيل مشروعك الإلكتروني وتركيب الأنظمة وتوصيلها واختبارها. يتحدد السعر النهائي حسب درجة تعقيد العمل ويُؤكَّد في عرض سعر قبل البدء.',array['Electronic assembly','Wiring','System installation','Project preparation','Connecting and testing'],array['التجميع الإلكتروني','توصيل الأسلاك','تركيب الأنظمة','تجهيز المشروعات','التوصيل والاختبار'],2),
  ('breadboard-troubleshooting-repair','search',null,'Breadboard Troubleshooting & Repair','فحص وإصلاح دوائر لوحة التجارب','We find wiring mistakes, fix connections and get your circuit working.','نكتشف أخطاء التوصيل ونصلح الوصلات حتى تعمل دائرتك.','Is your breadboard circuit not working? We inspect it, locate wiring errors, repair connections, and test and debug it. Attach a photo and your circuit diagram to your request.','دائرتك على لوحة التجارب لا تعمل؟ نفحصها ونحدد أخطاء التوصيل ونصلح الوصلات ثم نختبرها. أرفق صورة ومخطط الدائرة مع طلبك.',array['Circuit inspection','Wiring error detection','Troubleshooting','Connection repair','Testing and debugging'],array['فحص الدائرة','اكتشاف أخطاء التوصيل','تشخيص الأعطال','إصلاح الوصلات','الاختبار وتصحيح الأخطاء'],3),
  ('graduation-projects-support','graduation',null,'Graduation Projects & Engineering Support','دعم مشاريع التخرج والمشاريع الهندسية','Support from the idea to a working, tested project.','دعم من الفكرة حتى مشروع يعمل ومُختبَر.','We support engineering students from choosing an idea through planning, component selection, circuit design, supply, assembly, programming support, integration and testing.','ندعم طلاب الهندسة من اختيار الفكرة مروراً بالتخطيط واختيار المكوّنات وتصميم الدائرة والتوريد والتجميع ودعم البرمجة والدمج والاختبار.',array['Project idea selection','Planning','Component selection','Circuit design','Component supply','Assembly and wiring','Programming support','Integration','Testing and operation'],array['اختيار فكرة المشروع','التخطيط','اختيار المكوّنات','تصميم الدائرة','توريد المكوّنات','التجميع والتوصيل','دعم البرمجة','دمج الأجزاء','الاختبار والتشغيل'],4),
  ('industrial-business-projects','factory',null,'Industrial & Business Projects','المشاريع الصناعية ومشاريع الأعمال','Electronic solutions and component sourcing for businesses.','حلول إلكترونية وتوفير مكوّنات للأنشطة التجارية.','We help businesses with electronic solutions, industrial electronics support, custom systems, sourcing and technical implementation. Describe your need and we will come back with a quotation.','نساعد الأنشطة التجارية بحلول إلكترونية ودعم الإلكترونيات الصناعية وأنظمة مخصّصة وتوفير المكوّنات والتنفيذ الفني. صف احتياجك وسنرسل لك عرض سعر.',array['Business electronic solutions','Industrial electronics support','Custom systems','Sourcing','Technical implementation'],array['حلول إلكترونية للأعمال','دعم الإلكترونيات الصناعية','أنظمة مخصّصة','توفير المكوّنات','التنفيذ الفني'],5)
on conflict (slug) do nothing;

create or replace function send_quotation(p_request uuid, p_amount int, p_details text, p_days int, p_admin uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare r service_requests%rowtype; q uuid;
begin
  select * into r from service_requests where id = p_request for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if r.status in ('completed','delivered','cancelled') then raise exception 'REQUEST_CLOSED'; end if;
  update quotations set status = 'superseded' where request_id = p_request and status = 'sent';
  insert into quotations(request_id, amount_cents, details, estimated_days, created_by)
  values (p_request, p_amount, coalesce(p_details,''), p_days, p_admin) returning id into q;
  update service_requests set status = 'quotation_sent' where id = p_request;
  insert into service_request_events(request_id, status, from_admin) values (p_request, 'quotation_sent', true);
  return q;
end $$;

-- The customer's decision. Only the owner of the request, only on an open quotation.
create or replace function respond_quotation(p_quotation uuid, p_user uuid, p_accept boolean, p_note text)
returns uuid language plpgsql security definer set search_path = public as $$
declare q quotations%rowtype; r service_requests%rowtype; nxt text;
begin
  select * into q from quotations where id = p_quotation for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  select * into r from service_requests where id = q.request_id for update;
  if r.user_id <> p_user then raise exception 'NOT_FOUND'; end if;
  if q.status <> 'sent' or r.status in ('completed','delivered','cancelled') then raise exception 'QUOTATION_CLOSED'; end if;
  nxt := case when p_accept then 'approved' else 'under_review' end;
  update quotations set status = case when p_accept then 'accepted' else 'rejected' end, responded_at = now(), response_note = nullif(left(coalesce(p_note,''),500),'') where id = q.id;
  update service_requests set status = nxt where id = r.id;
  insert into service_request_events(request_id, status, message) values (r.id, nxt, nullif(left(coalesce(p_note,''),500),''));
  return r.id;
end $$;

revoke all on function send_quotation(uuid, int, text, int, uuid) from public, anon, authenticated;
revoke all on function respond_quotation(uuid, uuid, boolean, text) from public, anon, authenticated;
grant execute on function send_quotation(uuid, int, text, int, uuid) to service_role;
grant execute on function respond_quotation(uuid, uuid, boolean, text) to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('service-attachments','service-attachments', false, 4194304, array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do nothing;
