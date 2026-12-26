# Database
Migrations in `supabase/migrations/` are the source of truth. Money columns end in `_cents` and hold piastres.

| Table | Key columns | Relationships | Customer access (RLS) |
|---|---|---|---|
| profiles | full_name, phone, preferred_lang | 1:1 auth.users | own row |
| admin_users | username, role | auth.users | none |
| customer_addresses | address fields | auth.users | own |
| categories | slug, names, parent_id | self (one level) | active are public |
| products | sku, slug, price_cents, stock_quantity, track_inventory, status, low_stock_threshold | categories | active are public |
| product_images | storage_path, sha256 | products | images of public products |
| product_price_history, stock_movements | change records | products, orders | none |
| orders | status, payment_status, totals | auth.users | own |
| order_items | price and name snapshot | orders, products | own |
| payments, payment_proofs | amount, status, private file path | orders | own |
| coupons, coupon_redemptions | code, rules, uses | orders, auth.users | none |
| shipping_settings, site_settings | fees; editable content (`public.*` keys) | — | shipping and public content |
| services, service_statuses | bilingual content, labels | — | active services, all statuses |
| service_requests | request_no `SR-YYYY-NNNNNN`, status | services, auth.users | own |
| service_attachments, quotations, service_request_events | files, prices, history | service_requests | own |
| internal_notes | entity, note | any record | none |
| buy_requests, sell_requests | request details | auth.users | own |
| favorites | product per user | — | own |
| import_batches, import_items | image import state | products | none |
| audit_logs, rate_limits | security records | — | none |

Constraints worth knowing: an active product needs a price; stock cannot be negative; one open quotation per request; the last owner cannot be removed.
