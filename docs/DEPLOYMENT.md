# Deployment
## Preview (this branch)
Pushing `version-2` builds a Vercel Preview. **The Preview uses the same environment variables you give it: if they point at your live Supabase project, test orders and requests on the Preview are real records.** For safe testing create a second Supabase project and set its values for the Preview environment only.

## Release steps
1. Back up the database and storage (BACKUP-AND-RECOVERY.md).
2. Supabase → SQL Editor: run `0005`, `0006`, `0007`, `0008`, `0009`, `0010` in that order. Each is safe to run twice. Stop on the first error.
3. Supabase → Auth: set Site URL and redirect URLs; enable leaked-password protection.
4. Vercel: environment variables from `.env.example` for Production and Preview.
5. Run the smoke test on the Preview.
6. Merge `version-2` into `main`.

## Smoke test (not yet run against real Supabase)
Register → add to cart → checkout with a coupon → upload a proof → sign in at `/admin/login` → approve → download EN and AR invoices → send a service request with a PDF → quote it → accept it → check another customer cannot open either record → import 20 images.

## Rollback
Vercel → Deployments → promote the previous production deployment. The migrations only add objects, so V1 keeps running; the one visible difference is that moved admin notes appear empty in V1.

## Domain
Add your domain in Vercel → Domains and set the DNS records shown. HTTPS is automatic.

## Maintenance
Monthly `npm outdated` and `npm audit`; weekly audit-log review; rotate keys when staff change.
