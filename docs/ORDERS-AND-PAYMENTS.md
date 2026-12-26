# Orders and payments
1. Cart → checkout (signed in). The database recalculates prices, quantity rules, stock and shipping.
2. A discount code is checked again inside the order transaction; an invalid code cancels the whole order creation.
3. Payment status `unpaid` → customer uploads a screenshot to the private bucket → `pending_verification`.
4. Owner or manager approves (`paid`) or rejects with a reason. Never automatic.
5. Admin moves the order through confirmed, processing, shipped, delivered. Cancelling restores stock and the coupon use.
6. Invoice: `/api/orders/[id]/invoice` for the owner of the order or an admin, EN or AR.

**Shipping:** 150 EGP by default, free for Aswan; editable in Settings. An extra charge must be accepted by the customer.

**Coupons:** percent (1–90) or fixed EGP; minimum subtotal; minimum quantity (bulk and group orders); total and per-customer limits; date window.
