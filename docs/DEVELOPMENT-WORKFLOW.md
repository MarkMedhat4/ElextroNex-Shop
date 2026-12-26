# Development workflow
1. Branch from `version-2` (or `main` after release). Never commit to `main` directly.
2. Read `AGENTS.md`: Next.js 16 differs from older versions.
3. Database change: new numbered, idempotent migration with RLS and grants; add it to `supabase/tests/run.sh` and test it on a throwaway database.
4. Authorization first: `requireAdmin(cap)` in pages, `getAdminOrNull(cap)` in actions and routes.
5. Add strings to `en.ts` and `ar.ts` (a unit test checks the keys match). Use logical CSS (`ms-`, `start-`) for RTL.
6. `npm run typecheck && npm run lint && npm test && npm run build && npm run test:db && npm run test:e2e`.
7. Open a pull request, check the Preview, then merge after approval.
