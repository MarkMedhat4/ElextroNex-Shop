# Engineering services
Five services: Electronic Components Supply; Assembly & Installation (**starting price 500 EGP**); Breadboard Troubleshooting & Repair; Graduation Projects & Engineering Support; Industrial & Business Projects. Edit text, price and visibility in Admin → Services.

## Request flow
Customer: Request a Service → title, description, phone, contact preference, optional budget, up to 5 files (JPG, PNG, WEBP, PDF, 4 MB each) → tracks it under My Account → Service requests.

Admin: change status, message the customer, set an estimated date, keep internal notes, send a quotation (owner or manager). A new quotation replaces the open one. Accept sets **Approved**; reject returns to **Under Review**.

## Statuses
New Request, Under Review, Waiting for Customer Information, Quotation Sent, Awaiting Approval, Approved, In Progress, Testing, Completed, Delivered (final), Cancelled (final). English and Arabic labels are stored in `service_statuses` and editable under Admin → Services; the codes are fixed. Customers can cancel up to Awaiting Approval.

Customers are not notified automatically. Check the request list, and contact them with the WhatsApp, call or email buttons.
