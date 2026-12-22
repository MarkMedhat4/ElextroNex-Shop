import { describe, expect, it } from "vitest";
import { formatEgp, toPiastres } from "@/lib/money";
import { registerSchema, shippingSchema, cartLinesSchema, buyRequestSchema } from "@/lib/validation/schemas";
import { sniffImage } from "@/lib/uploads";
import en from "@/lib/i18n/en";
import ar from "@/lib/i18n/ar";

describe("money", () => {
  it("converts EGP to integer piastres without float drift", () => {
    expect(toPiastres(3.75)).toBe(375);
    expect(toPiastres(0.1 + 0.2)).toBe(30);
    expect(toPiastres(3000)).toBe(300000);
  });
  it("formats EGP for both locales", () => {
    expect(formatEgp(375, "en")).toContain("3.75");
    expect(formatEgp(30000, "en")).toBe("300 EGP");
    expect(formatEgp(30000, "ar")).toContain("ج.م");
  });
});

describe("validation", () => {
  const ok = { first_name: "Ali", last_name: "Hassan", street: "1 Nile St", city: "Aswan", governorate: "Aswan", phone: "+201220085313", email: "a@b.co" };
  it("accepts a valid shipping form and forces Egypt", () => { expect(shippingSchema.parse(ok).country).toBe("Egypt"); });
  it("rejects unknown governorate / bad phone / bad email", () => {
    expect(shippingSchema.safeParse({ ...ok, governorate: "Atlantis" }).success).toBe(false);
    expect(shippingSchema.safeParse({ ...ok, phone: "abc" }).success).toBe(false);
    expect(shippingSchema.safeParse({ ...ok, email: "nope" }).success).toBe(false);
  });
  it("enforces password strength", () => {
    const base = { full_name: "Mark M", email: "m@x.co", phone: "+201000000000" };
    expect(registerSchema.safeParse({ ...base, password: "short1" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, password: "onlyletterslong" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, password: "Longenough123" }).success).toBe(true);
  });
  it("bounds cart lines and ignores any client price field", () => {
    const id = "11111111-1111-4111-8111-111111111111";
    expect(cartLinesSchema.safeParse([{ id, qty: 0 }]).success).toBe(false);
    expect(cartLinesSchema.safeParse([{ id, qty: 10001 }]).success).toBe(false);
    const parsed = cartLinesSchema.parse([{ id, qty: 2, price: 1 }]);
    expect(parsed[0]).toEqual({ id, qty: 2 });
  });
  it("validates buy requests", () => { expect(buyRequestSchema.safeParse({ product_name: "x", quantity: 0, contact: "123" }).success).toBe(false); });
});

describe("uploads", () => {
  const pad = (b: number[]) => new Uint8Array([...b, ...new Array(20).fill(0)]);
  it("detects real image types by magic bytes", () => {
    expect(sniffImage(pad([0xff, 0xd8, 0xff, 0xe0]))?.mime).toBe("image/jpeg");
    expect(sniffImage(pad([0x89, 0x50, 0x4e, 0x47]))?.mime).toBe("image/png");
    expect(sniffImage(new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0, 0]))?.mime).toBe("image/webp");
  });
  it("rejects scripts and SVG disguised as images", () => {
    expect(sniffImage(new TextEncoder().encode("<svg onload=alert(1)></svg>   "))).toBeNull();
    expect(sniffImage(new TextEncoder().encode("<?php system($_GET[0]); ?>"))).toBeNull();
  });
});

describe("i18n", () => {
  it("Arabic dictionary has exactly the same keys as English", () => {
    const keys = (o: unknown, p = ""): string[] => (o && typeof o === "object" ? Object.entries(o).flatMap(([k, v]) => keys(v, `${p}${k}.`)) : [p]);
    expect(keys(ar).sort()).toEqual(keys(en).sort());
  });
  it("shipping notice is the exact owner-approved Arabic text", () => {
    expect(en.shippingNotice).toBe("عميلنا العزيز\nنتشرف بطلبكم من ElectroNex ونشكركم على ثقتكم بنا.\nنود إفادتكم بأن بعض الطلبات ذات الوزن الثقيل أو الحجم الكبير قد تستوجب تكلفة شحن إضافية. سيتم إبلاغكم بهذه التكلفة الإضافية (إن وجدت) قبل الشحن وتأكيدها. ونؤكد لكم حرصنا الدائم على تقديم أفضل خدمة بأعلى جودة وبأقل تكلفة ممكنة.\nشاكرين تفهمكم وتعاونكم.");
    expect(ar.shippingNotice).toBe(en.shippingNotice);
  });
});
