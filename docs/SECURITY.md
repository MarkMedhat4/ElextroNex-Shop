# Security notes
- **Secrets:** only in environment variables. `.env*` is git-ignored; `.env.example` has names only. The service-role key is used solely in server code (`src/lib/supabase/admin.ts`, scripts) after Zod validation and authorization.
- **Admin:** username→private login email via env, plus `admin_users` membership checked on the server for every page, action and API route. No password exists in the repository; `npm run admin:create` takes it at a hidden prompt or `ADMIN_PASSWORD` env.
- **Database:** RLS on all tables; order creation/cancellation and rate limiting via SECURITY DEFINER RPCs granted to `service_role` only. Price snapshots are stored in `order_items`.
- **Payments:** screenshots go to the private `payment-proofs` bucket; access via signed URLs; status changes only by admin and audited.
- **Uploads:** size limit, MIME allow-list and magic-byte verification.
- **Web:** CSP, HSTS, nosniff, frame deny, Referrer-Policy, Permissions-Policy; `/admin` has `X-Robots-Tag: noindex` and is excluded from robots/sitemap. CSV export neutralises formula injection.
- **Before launch:** rotate any keys shared in chat, enable Supabase MFA for the admin, set a strong unique password, review Supabase Auth email settings, and run the smoke test in DEPLOYMENT.md.
