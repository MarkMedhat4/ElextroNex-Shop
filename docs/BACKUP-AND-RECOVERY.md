# Backup and recovery
The free Supabase plan may not include downloadable automatic backups; make your own.

## Database
```bash
pg_dump "$DATABASE_URL" --no-owner -Fc -f electronex-$(date +%F).dump
```
`DATABASE_URL` is in Supabase → Connect. Keep it out of files and chat. Back up before every migration and at least weekly.

## Storage
Download the buckets `product-images`, `payment-proofs`, `request-uploads`, `service-attachments` (dashboard or Supabase CLI). Database dumps do not contain files. Keep the original image folder on a second drive.

## Restore
Restore into a **new, empty** Supabase project first (`pg_restore --no-owner -d "$NEW_DATABASE_URL" file.dump`), re-upload storage, check orders and totals, then point Vercel at it. Do not restore over the live project without a fresh backup. This restore procedure has not been rehearsed.

## Code
GitHub branches and Vercel's previous deployments.
