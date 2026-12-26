# Testing
## Report (26 December 2026)
| Test | Result | Environment |
|---|---|---|
| TypeScript, ESLint, production build | pass | local |
| Unit tests (40) | pass | local |
| Database tests: orders/RLS, image import, V2 | pass; migrations 0005–0010 also run twice | real PostgreSQL 16, stubbed Supabase auth/storage |
| Playwright suite (19: EN/AR, mobile, cart, admin gate) | pass | mock Supabase API |
| Customer and admin journeys: register, service request + PDF, quotation accept, coupon order, payment proof, approval, EN/AR invoice, cancel, inventory, roles, added manager, isolation, 360 px EN/AR overflow | pass | PostgreSQL + PostgREST with **emulated** Auth and Storage (ad-hoc script, not in the repository) |
| Image importer, 20 and 100 generated images | pass | same emulated backend |

**Not tested:** real Supabase Auth, email confirmation, Storage and signed URLs; the Preview with V2 migrations applied; real product photos; load testing; screen readers; browsers other than Chromium.

Commands: README section 15.
