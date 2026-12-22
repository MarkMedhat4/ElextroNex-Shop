import { describe, expect, it } from "vitest";
import fs from "node:fs";
import { renderInvoice, type InvoiceData } from "@/lib/pdf/invoice";

const data: InvoiceData = {
  order: { order_no: "ENX-2026-001001", created_at: "2026-11-25T08:00:00Z", status: "confirmed", payment_status: "paid", payment_method: "instapay", first_name: "مارك", last_name: "مدحت", company: null, phone: "+201220085313", email: "test@example.com", street: "شارع النيل 12", apartment: null, city: "أسوان", governorate: "Aswan", country: "Egypt", subtotal_cents: 60300, discount_cents: 0, shipping_cents: 0, extra_shipping_cents: 0, extra_shipping_status: "none", total_cents: 60300 },
  items: [
    { sku: "ENX-MB-001", name_en: "ESP32 Development Board", name_ar: "لوحة تطوير ESP32", unit_price_cents: 30000, quantity: 2, line_total_cents: 60000 },
    { sku: "ENX-EC-015", name_en: "Resistor (pack of 10)", name_ar: "مقاومة (عبوة 10 قطع)", unit_price_cents: 100, quantity: 3, line_total_cents: 300 },
  ],
};

describe("invoice PDF", () => {
  for (const lang of ["en", "ar"] as const) {
    it(`renders a valid ${lang} PDF`, async () => {
      const buf = await renderInvoice(data, lang);
      expect(buf.subarray(0, 5).toString()).toBe("%PDF-");
      expect(buf.length).toBeGreaterThan(8000);
      if (process.env.SAVE_PDF) fs.writeFileSync(`${process.env.SAVE_PDF}/invoice-${lang}.pdf`, buf);
    }, 60000);
  }
});
