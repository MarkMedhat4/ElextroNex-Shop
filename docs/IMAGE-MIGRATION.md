# Product Image Importer

Admin → **Images** (`/admin/images`). Branch: `version-2`.

## One-time setup
1. Back up the database and keep a copy of the original image folder on a second drive.
2. Supabase → SQL Editor → run `supabase/migrations/0005_image_import.sql`. It only adds tables, columns, one unique index and two functions, and can be run twice.
3. Open `/admin/images`. If it offers **Index existing images**, run it once so images already in the store are recognised as duplicates.

No new environment variables. Use desktop Chrome or Edge.

## Workflow
| Step | What happens |
| --- | --- |
| Create batch | Set step size, optimisation and auto-approval (off by default) |
| Select folder | Files are read **on your computer**: type, size, dimensions, SHA-256, perceptual hash, thumbnail. Only these details and a small thumbnail are saved, in private tables |
| Match | Product ID, SKU, product number + name, exact name are certain. Similar names and look-alike pictures are suggestions only |
| Duplicates | Exact and look-alike groups are labelled. Nothing is deleted |
| Review | Approve, reject, change product, set order and primary image, bulk actions |
| Upload approved | Optimised WebP (or original) goes to `product-images`; the database record is written after the stored file is verified |

**Pause / resume:** use the buttons. After closing the browser, open the batch and select the same folder again: finished files are skipped and decisions are kept.
**Retry:** failed uploads stay approved; press **Upload approved** again.

## File names that match by themselves
`SKU….jpg`, `<product-id>.jpg`, `<exact product name>.jpg`, `product_123_Name.jpg`, `Product_015_Name/Name_02.jpg`.

## Unmatched images
**Create draft products** makes one hidden draft per name, with no price and no stock. Add prices and publish from Admin → Products.

## Safety rules built in
- Source files are never modified or deleted.
- No storage upload or product change before approval.
- An existing primary image is replaced only if you tick **Primary image**.
- The same source file cannot be attached twice to one product.
- Admin and same-origin checks on every API route; importer tables are closed to public keys; actions are written to the audit log.

## Full migration order
1. 20 images → check the product pages.
2. 100 images → check storage usage in Supabase and extrapolate to your whole folder.
3. The rest, in batches of about 500 so each review stays manageable.

## Limits
- "Remove" on a product page unlinks an image and keeps the stored file.
- Look-alike detection can flag similar parts photographed the same way, and misses crops or rotations.
- Files over 25 MB or 50 megapixels are rejected. GIF and SVG are not accepted.
- There is no rollback button for a finished batch; `product_images.source_file` and `original_filename` identify what was imported.

## Tests
- `npm test`: matching, duplicate grouping, integrity checks.
- `npm run test:db`: approval gate, idempotent commit, primary-image protection, access control.
- Browser runs with 20 and 100 generated sample images were done against real Postgres 16 and PostgREST with **emulated** Supabase Auth and Storage. Test on your real project before the full migration.
