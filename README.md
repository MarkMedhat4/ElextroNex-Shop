# ElectroNex — Version 2
**ElectroNex — Your Electronics Projects Start Here!** · *Your Project • Our Supply*

> Founder: Eng. Mark Medhat · WhatsApp +201097290636 · https://www.facebook.com/share/1Hn4EXp5Qg/ · Powered by Eng:MarkMedhat

> **Before you use V2 on your store:** run database migrations `0005`–`0010` (section 24). Without them the new features show a "migration needed" notice or a built-in fallback.

## 1. Project overview
A bilingual (English LTR / Arabic RTL) electronics e-commerce and engineering-services platform: storefront, customer accounts and a hidden admin dashboard at `/admin`. Money is stored as integer piastres; prices, discounts, shipping and stock are computed in the database, never by the browser.

## 2. Business description
ElectroNex supplies electronic components, boards, kits and engineering support to students and engineers in Egypt, with a focus on Aswan and Upper Egypt.

## 3. Features
**Customers:** home, catalog with categories and sub-categories, search, filters, sorting, product page, favorites, cart, Build-Your-Own-Kit, checkout with discount codes, InstaPay / Orange Cash with payment screenshot, order history, PDF invoice (EN/AR), Buy & Sell, group orders, **Our Services** (5 services), service requests with attachments and budget, quotations (accept / reject), request tracking, profile and addresses, FAQ, privacy, terms, contact.

**Admin:** dashboard and analytics, products, categories, inventory with stock history and low-stock list, orders and payment verification, coupons, customers, Buy & Sell requests, service requests and quotations, services, image importer, team roles, website content and shipping settings, audit log, CSV export.

**Not included:** online card payment gateway, automatic WhatsApp or email notifications for orders and requests, bulk product import from CSV, enforced multi-factor sign-in in the app.

## 4. Technology stack
Next.js 16 (App Router) · React 19 · TypeScript (strict) · Tailwind CSS v4 · Supabase (PostgreSQL, Auth, Storage) · Zod · react-pdf · Vitest · Playwright · Vercel.

## 5. Architecture
Server components read data; server actions and route handlers validate (Zod), authorize, then write. Customer reads go through Row Level Security; privileged writes use the service-role key on the server only. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## 6. Folder structure
```
src/
  app/(store)/[lang]/   storefront pages (en, ar)
  app/(admin)/admin/    admin login and dashboard (English)
  app/actions/          server actions
  app/api/              uploads, invoice, import, export, search
  components/           ui, layout, shop, services, account, admin
  lib/                  auth, roles, money, security, i18n, shop, services, import, pdf, supabase
supabase/migrations/    0001–0010 SQL, apply in order
supabase/tests/         database tests (throwaway Postgres only)
supabase/seed.sql       approved catalog
scripts/                admin creator, catalog builder, command-line image importer
tests/                  unit and browser tests
data/                   approved catalog source
assets/                 Arabic font for PDF invoices
docs/                   detailed documentation
```

## 7–8. Database architecture, tables and relationships
PostgreSQL with RLS on every table. Main groups: identity (`profiles`, `admin_users`, `customer_addresses`), catalog (`categories`, `products`, `product_images`, `product_price_history`, `stock_movements`, `import_batches`, `import_items`), sales (`orders`, `order_items`, `payments`, `payment_proofs`, `coupons`, `coupon_redemptions`, `shipping_settings`), services (`services`, `service_statuses`, `service_requests`, `service_attachments`, `quotations`, `service_request_events`), other (`buy_requests`, `sell_requests`, `favorites`, `internal_notes`, `site_settings`, `audit_logs`, `rate_limits`). Full column and relationship notes: [docs/DATABASE.md](docs/DATABASE.md).

## 9. Supabase setup
1. Create a project (or use the existing one, after a backup).
2. SQL Editor: run `supabase/migrations/` files in number order, then `supabase/seed.sql` on a **new** project only.
3. Auth → URL configuration: set the Site URL and redirect URLs.
4. Auth → enable leaked-password protection.
Buckets: `product-images` (public); `payment-proofs`, `request-uploads`, `service-attachments` (private, short-lived signed URLs).

## 10. Authentication and authorization
Customers use Supabase email/password. Admins sign in at `/admin/login` with a username mapped to a private email; membership and role (`owner`, `manager`, `staff`) are checked on the server for every page, action and API route. Details: [docs/AUTHENTICATION.md](docs/AUTHENTICATION.md).

## 11. Environment variables
| Name | Meaning |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | secret key, server only |
| `NEXT_PUBLIC_SITE_URL` | public address (sitemap, links) |
| `ADMIN_USERNAME` | name typed on the admin login page |
| `ADMIN_LOGIN_EMAIL` | private email of the owner's auth account |

Copy `.env.example` to `.env.local`. Never commit real values.

## 12. Installation requirements
Node.js 22+, npm 10+, a Supabase project. Database tests also need PostgreSQL 16; browser tests need Chromium.

## 13. Local development setup
```bash
npm install
cp .env.example .env.local   # then fill the values
npm run admin:create         # creates or updates the owner; password typed at a hidden prompt
```

## 14. Running locally
```bash
npm run dev      # http://localhost:3000
```

## 15. Build and testing
```bash
npm run build && npm start
npm run typecheck && npm run lint
npm test                                   # unit
npx playwright install chromium && npm run test:e2e   # browser tests against a mock API
PGHOST=localhost PGUSER=postgres npm run test:db      # THROWAWAY database only (it drops enx_test)
```
Results of the last run: [docs/TESTING.md](docs/TESTING.md).

## 16. Adding new features
Add a migration with the next number (idempotent, with RLS), a Zod schema, a server action that calls `requireAdmin(capability)` or checks the signed-in user, translations in **both** `src/lib/i18n/en.ts` and `ar.ts`, then tests. See [docs/DEVELOPMENT-WORKFLOW.md](docs/DEVELOPMENT-WORKFLOW.md).

## 17. Products and categories
Admin → Products / Categories. A product cannot be published without a price. Categories may have one level of sub-categories. See [docs/PRODUCTS.md](docs/PRODUCTS.md).

## 18. Images
Admin → Images: select a folder, review matches and duplicates, approve, upload. Test with 20, then 100 images before the rest. **Confirm you have the right to publish the images** (the old download manifest points to ram-e-shop.com). See [docs/IMAGE-MIGRATION.md](docs/IMAGE-MIGRATION.md).

## 19. Orders and payments
Checkout → choose InstaPay or Orange Cash → pay Eng. Mark Medhat / مهندس مارك مدحت on +201220085313 → upload screenshot → owner or manager approves or rejects. Nothing is approved automatically. See [docs/ORDERS-AND-PAYMENTS.md](docs/ORDERS-AND-PAYMENTS.md).

## 20–21. Engineering services, requests and quotations
Admin → Services edits the five services (only Assembly & Installation shows a starting price, 500 EGP). Admin → Service requests changes status, writes internal notes and sends quotations. See [docs/ENGINEERING-SERVICES.md](docs/ENGINEERING-SERVICES.md).

## 22. GitHub branching
`main` = production. `version-2` = this release, reviewed on a Vercel Preview. Merge into `main` only after final approval.

## 23. Vercel deployment
See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## 24. Database migrations
| File | Adds | On your live project |
|---|---|---|
| 0001–0004 | V1 schema, RLS, order functions, storage | already applied |
| 0005 | image importer | **run** |
| 0006 | roles, sub-categories, stock history, private notes | **run** (moves existing admin notes, see below) |
| 0007 | coupons | **run** |
| 0008 | services, requests, quotations | **run** |
| 0009 | analytics | **run** |
| 0010 | security-advisor fixes | **run** |

0006 moves `admin_notes` from orders and Buy & Sell requests into `internal_notes`, because V1 let a customer read notes on their own records. The old V1 admin screen will then show those notes as empty; V2 shows them.

## 25. Backup and recovery
See [docs/BACKUP-AND-RECOVERY.md](docs/BACKUP-AND-RECOVERY.md). Back up **before** running migrations.

## 26. Security guidelines
See [docs/SECURITY.md](docs/SECURITY.md).

## 27. Troubleshooting
| Symptom | Fix |
|---|---|
| "needs the database migration" in admin | run the named SQL file |
| Cannot sign in at `/admin/login` | check `ADMIN_USERNAME`, `ADMIN_LOGIN_EMAIL`, and that the account is in `admin_users` |
| Upload rejected | images/PDF up to 4 MB; type is checked from file contents |
| Images do not load | `NEXT_PUBLIC_SUPABASE_URL` must be set **at build time** |
| Arabic text wrong in PDF | keep the font files in `assets/` |

## 28. Production deployment checklist
- [ ] Database and storage backup taken
- [ ] Migrations 0005–0010 applied
- [ ] Environment variables set in Vercel (Production and Preview)
- [ ] Admin password strong and not reused; old password treated as exposed (it is in Git history)
- [ ] Leaked-password protection on; MFA for the owner account
- [ ] FAQ, privacy and terms text reviewed; Arabic reviewed by a native speaker
- [ ] Image rights confirmed
- [ ] Smoke test in docs/DEPLOYMENT.md passed on the Preview
- [ ] `version-2` merged into `main`
