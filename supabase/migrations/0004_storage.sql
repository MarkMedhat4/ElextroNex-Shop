-- Public bucket for product photos (served via CDN). Private bucket for payment proofs & user uploads.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images','product-images', true, 10485760, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do nothing;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('payment-proofs','payment-proofs', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('request-uploads','request-uploads', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
-- No storage.objects policies for the private buckets: only the service role (server) can read/write,
-- and customers/admins receive short-lived signed URLs generated server-side after authorization.
create policy "product images are public" on storage.objects for select using (bucket_id = 'product-images');
