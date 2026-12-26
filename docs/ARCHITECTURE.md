# Architecture
```
Browser ─► Next.js on Vercel ─► Supabase (Auth, PostgreSQL + RLS, Storage)
            proxy.ts: language redirect, session refresh
```
- **Route groups:** `(store)/[lang]` is the public site in `en` and `ar` (`dir` follows the language). `(admin)/admin` is English only, `noindex`, and never linked from the public site.
- **Two database clients:** the session client (`lib/supabase/server.ts`) is limited by RLS; the service client (`lib/supabase/admin.ts`) is server only and used after validation and authorization.
- **Business rules live in SQL** (`create_order`, `create_order_with_coupon`, `cancel_order`, `adjust_stock`, `send_quotation`, `respond_quotation`, `commit_import_item`), so they are transactional.
- **Files:** server actions and route handlers accept at most about 4 MB per request (Vercel limit).
- **Missing migrations:** pages keep working; services fall back to `lib/services/default-services.json`, analytics to simple counts, and admin screens say which file to run.

## Decisions
| Decision | Reason |
|---|---|
| Keep V1 `create_order` and wrap it for coupons | no change to the proven order path |
| Roles as a column on `admin_users`, capability map in `lib/admin-roles.ts` | one place to read and change permissions |
| Internal notes in a separate table | RLS works per row, not per column |
| Status labels stored in the database | editable without a release |
