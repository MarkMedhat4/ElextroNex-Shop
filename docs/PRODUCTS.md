# Products, categories and inventory
- **Add a product:** Admin → Products → New. English and Arabic names, SKU, category, price, unit, minimum quantity and step, specifications, images.
- **Status:** draft (hidden), active (needs a price), archived.
- **Categories:** Admin → Categories. A parent may have sub-categories (one level). Filtering by a parent includes its children.
- **Stock:** `track_inventory` off means availability is not enforced. Entering stock in the product form or Inventory turns tracking on.
- **Inventory screen:** adjust by SKU with a reason; low and out-of-stock list; the last 100 movements. Orders deduct stock and cancellations restore it.
- **Alert level:** per product, set from the low-stock list.
- **Prices:** only approved prices. Never publish invented prices or stock.
- **Images:** single uploads on the product page (up to 4 MB) or the bulk importer (IMAGE-MIGRATION.md).
