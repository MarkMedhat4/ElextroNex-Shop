# Security
## Controls
- Secrets only in environment variables; `.env*` is git-ignored; `.env.example` holds placeholders.
- Server-side authorization with roles on every admin page, action and route.
- RLS on all tables. Order, coupon, stock and quotation functions are executable by the service role only.
- Zod validation; database-backed rate limits on login, registration, orders, uploads and requests.
- Origin checks on upload and import routes; server actions use Next.js origin protection.
- Uploads: size limit and magic-byte check; private buckets with 5-minute signed URLs.
- CSP, HSTS, nosniff, frame deny, Referrer-Policy, Permissions-Policy; CSV export neutralises formulas.

## Review report (26 December 2026)
| Check | Result |
|---|---|
| Service-role keys, API keys, private keys in Git history | none found by pattern scan |
| **Old admin password and admin email in Git history** | **found** in the first commit (`.env.example`). The password has been changed by the owner. Never reuse it. Removing it needs a history rewrite and force push, which was not done |
| Customer could read admin notes on own orders and requests (V1) | fixed by migration 0006 (**not yet applied**) |
| Trigger functions callable over REST; unpinned `search_path` | fixed by migration 0010 (**not yet applied**) |
| Cross-customer access to a request or its files; fake PDF; staff escalation | refused in browser tests on an emulated backend |
| `npm audit` (including development tools) | 0 vulnerabilities after `npm audit fix` |
| Supabase security advisor (live, read only) | also reports: leaked-password protection off; `pg_trgm` in the public schema (accepted); `rls_auto_enable` executable by anon (not created by this code, review it) |

## Remaining risks
- CSP allows inline scripts (Next.js bootstrap).
- Rate limiting allows requests if the database check fails.
- Search suggestions and invoice downloads are not rate limited.
- MFA is not enforced by the application.
- Uploaded files are not virus scanned; open customer files with care.
