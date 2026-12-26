# Authentication and authorization
**Customers:** Supabase Auth email and password; session cookie refreshed in `proxy.ts`; login and registration are rate limited.

**Admins:** `/admin/login` takes `ADMIN_USERNAME` and a password. The server signs in with `ADMIN_LOGIN_EMAIL` and then requires a row in `admin_users`. Other admins added under Admin → Team must first register and confirm their email on the website. They have a role there, but the username login maps to the owner email only, so **additional admins sign in through the customer login page and then open `/admin`**.

| Capability | owner | manager | staff |
|---|---|---|---|
| Orders, Buy & Sell, service requests | yes | yes | yes |
| Payment approval, quotations, catalog, inventory, coupons, customers, analytics, export | yes | yes | no |
| Settings, team, audit log | yes | no | no |

Create or reset the owner: `npm run admin:create`. No password is stored in the repository. Turn on MFA for the owner in Supabase where available; the app does not enforce it.
