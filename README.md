# ElectroNex — Version 1.0
**YOUR PROJECT • OUR SUPPLY** · Electronics components e-commerce for students and engineers in Egypt.
Bilingual (English LTR / Arabic RTL) · Next.js 16 · React 19 · TypeScript (strict) · Tailwind v4 · Supabase · Vercel.

> Founder: Eng. Mark Medhat · Powered by Eng:MarkMedhat · WhatsApp +201097290636 · https://www.facebook.com/share/1Hn4EXp5Qg/

## 1. Overview
Storefront (catalog, search, cart, favorites, Build-Your-Own-Kit, checkout, accounts, invoices, Buy & Sell) plus a hidden `/admin` panel (products, categories, orders, payments, customers, requests, settings, audit log). Money is stored as integer piastres; prices and stock are always computed on the server.

## 2. Status — read this first (honest verification report)
| Area | Status |
|---|---|
| TypeScript, ESLint, production build | Executed, pass |
| 23 unit tests (money, Zod schemas, i18n key parity, catalog, PDF render, importer core, password policy) | Executed, pass |
| 19 Playwright E2E tests (EN/AR, mobile, search, cart, server-priced totals, favorites, kit, admin gate) | Executed, pass — **against a mock Supabase REST API**, not a real project |
| SQL tests: schema, RLS, `create_order` / `cancel_order` RPCs, stock, price snapshots | Executed on a real local Postgres 16 with stubbed Supabase roles/auth/storage, pass |
| Arabic + English PDF invoices | Rendered and inspected |
| Real Supabase Auth, Storage, signed URLs | **Not tested** (no project available) |
| Real order → payment proof upload → admin approval through the UI | **Not tested end to end**; code is type-checked/linted/built; SQL layer tested |
| Bulk image import against real Drive + Supabase | **Not run**; tested only on synthetic fixtures with `--dry-run` |
| Vercel deployment, custom domain | **Not done** |
| WhatsApp order notification automation | **Not implemented** (WhatsApp contact links only) |
| Admin bulk product CSV import page | **Not implemented** (use `import:images` and the admin product form) |

Run the checklist in `docs/DEPLOYMENT.md` ("First-launch smoke test") on your real project before going live.

## 3. Requirements
Node.js 22+, npm 10+, a Supabase project, (optional) Vercel + GitHub, `psql`/Postgres 16 for DB tests, Chromium for E2E.

## 4. Install
```bash
npm install
cp .env.example .env.local   # fill the values (see §5)
```

## 5. Environment variables (`.env.example` lists names only)
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (server only), `NEXT_PUBLIC_SITE_URL`, `ADMIN_USERNAME`, `ADMIN_LOGIN_EMAIL`. Never commit `.env*`.

## 6. Database setup (Supabase)
1. Create a Supabase project.
2. SQL Editor → run in order: `supabase/migrations/0001_schema.sql`, `0002_rls.sql`, `0003_functions.sql`, `0004_storage.sql`, `0005_image_import.sql` (or `supabase db push` with the CLI).
3. Run `supabase/seed.sql` — loads the **77 approved products** and 10 categories exactly as approved (prices unchanged). Products without an approved price stay **draft**.
4. Buckets created: `product-images` (public), `payment-proofs` and `request-uploads` (private, signed URLs only).

## 7. Create the admin account (no password in the repo)
```bash
export NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... ADMIN_LOGIN_EMAIL=you@private-mail.com
npm run admin:create      # prompts for the password (hidden), min 12 chars, mixed
```
Sign in at `/admin/login` with username `ENG:MARKMEDHAT`. Enable MFA in Supabase and use a unique password. `/admin` is not linked anywhere public, is `noindex`, and is guarded on the server.

## 8. Run locally
```bash
npm run dev      # http://localhost:3000  (redirects to /en or /ar)
```

## 9. Build & start
```bash
npm run build && npm start
```

## 10. Tests
```bash
npm run typecheck && npm run lint
npm test                          # unit
PW_CHROMIUM_PATH=/path/to/chrome npm run test:e2e   # optional var; otherwise Playwright's own browser (npx playwright install chromium)
PGHOST=... PGUSER=postgres npm run test:db          # needs a THROWAWAY Postgres; never point at production
```

## 11. Image import
Use the admin importer (**Admin → Images**): see [`docs/IMAGE-MIGRATION.md`](docs/IMAGE-MIGRATION.md). The command-line importer below still works, but it uploads without review.

```bash
npm run import:images -- --dir ./images --dry-run        # preview only, no network
npm run import:images -- --dir ./images --concurrency 4  # real import (service role env needed)
npm run import:images -- --dir ./images --retry-failed   # resume / retry
```
Supported names: `product_NNN_Name.ext` and `Product_NNN_Name/Name_NN.ext`. Originals are never changed. Unknown products are created as **draft, no price, needs_review**; duplicates are detected by SHA-256. Output in `import-logs/<time>/`: `import.jsonl, failed.csv, review.csv, duplicates.csv, summary.json, proposed-prices-template.csv`. `data/downloaded_images.csv` is the download manifest (6,800 rows / 2,859 products). **Rights note:** the manifest shows these images were downloaded from ram-e-shop.com. Confirm you have permission to use them before publishing.

## 14. Catalog & pricing rules
Prices come only from the approved list. No invented prices or stock: `track_inventory=false` until you enter stock. A product cannot be `active` without a price (DB check constraint).

## 15. Checkout & payments
Flow: cart → checkout → pick InstaPay or Orange Cash → pay to Eng. Mark Medhat / مهندس مارك مدحت, +201220085313 → upload screenshot → admin approves or rejects with a reason. Payments are never auto-approved. Shipping: 150 EGP via Aramex, free for Aswan, configurable in Admin → Settings; extra charges need customer confirmation.

## 16. Invoices
`GET /api/orders/[id]/invoice` (owner or admin) renders an EN/AR PDF (Cairo font bundled) including the Arabic shipping notice.

## 17. Security summary
RLS deny-by-default, server-side admin authorization, Zod validation, DB-backed rate limiting, origin (CSRF) checks, magic-byte upload sniffing, private buckets + signed URLs, audit log, CSP and security headers, service-role key server-only, server-side prices/stock, transactional order RPC. Details: `docs/SECURITY.md`.

## 18. Project layout
`src/app/(store)/[lang]` storefront · `src/app/(admin)/admin` admin · `src/app/actions` server actions · `src/app/api` route handlers · `src/lib` (i18n, money, auth, security, shop, pdf) · `src/components` · `supabase/` migrations, seed, SQL tests · `scripts/` importer, admin creator, catalog builder · `tests/` unit + E2E · `docs/`.

## 19. Deployment
See `docs/DEPLOYMENT.md` (Vercel, env vars, domain/HTTPS, backups, maintenance).

## 20. Known limitations / next steps
See §2, plus: Arabic product names/descriptions must be reviewed by a native speaker; CSP uses `'unsafe-inline'` scripts (Next.js inline bootstrap; nonce hardening is future work); WhatsApp order notifications and admin CSV bulk import are future items.
