# Deployment & maintenance
## Vercel
1. Push the repo to GitHub, import it in Vercel (framework: Next.js).
2. Add env vars from `.env.example` (Production + Preview). Set `NEXT_PUBLIC_SITE_URL=https://electronex.com`.
3. In Supabase run the migrations and seed (README §6) and `npm run admin:create` locally against the production project.
4. Supabase Auth → URL configuration: Site URL `https://electronex.com`, add redirect URLs.
## Domain / HTTPS
Add `electronex.com` and `www` in Vercel → Domains, set the DNS records Vercel shows. HTTPS certificates are automatic; HSTS is sent by the app.
## First-launch smoke test (not yet run on a real project)
Register a customer → add to cart → checkout (Aswan = free shipping) → upload a proof → sign in at /admin/login → approve → download the PDF invoice (EN and AR) → verify the proof URL is not public → confirm another customer cannot open the order.
## Backups
Enable Supabase daily backups (Pro) or schedule `pg_dump`; periodically export `orders` CSV from Admin → Orders. Storage buckets should be backed up separately.
## Maintenance
Update dependencies monthly (`npm outdated`), review audit logs weekly, rotate keys on staff changes, re-run `npm run test:all` and `npm run test:db` before each release.
## Prices
Fill `import-logs/*/proposed-prices-template.csv` with approved prices, then enter them in Admin → Products and activate. Never publish an unpriced product.
