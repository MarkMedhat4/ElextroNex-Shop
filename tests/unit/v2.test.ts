import { describe, expect, it } from "vitest";
import { CAPABILITIES, ROLES, can, toRole } from "@/lib/admin-roles";
import { parseBlocks } from "@/lib/content";
import { sniffAttachment } from "@/lib/uploads";
import { couponCodeSchema, serviceRequestSchema } from "@/lib/validation/schemas";
import { couponError } from "@/lib/shop/coupons";
import { getDictionary } from "@/lib/i18n";

describe("admin roles", () => {
  it("owner can do everything", () => {
    for (const cap of Object.keys(CAPABILITIES) as (keyof typeof CAPABILITIES)[]) expect(can("owner", cap)).toBe(true);
  });
  it("staff cannot approve money or change the team", () => {
    for (const cap of ["payments", "quotations", "settings", "admins", "audit", "catalog"] as const) expect(can("staff", cap)).toBe(false);
  });
  it("treats a pre-migration admin as owner and an unknown role as staff", () => {
    expect(toRole(undefined)).toBe("owner");
    expect(toRole("root")).toBe("staff");
    expect(ROLES).toContain(toRole("manager"));
  });
});

describe("content blocks", () => {
  it("splits on blank lines and drops headings without text", () => {
    expect(parseBlocks("Q one\r\nA one\n\nLonely\n\nQ two\nline\nline")).toEqual([{ h: "Q one", p: "A one" }, { h: "Q two", p: "line\nline" }]);
  });
});

describe("attachments", () => {
  const bytes = (s: string) => new TextEncoder().encode(s.padEnd(20, " "));
  it("accepts a PDF by its magic bytes and rejects HTML", () => {
    expect(sniffAttachment(bytes("%PDF-1.7"))?.ext).toBe("pdf");
    expect(sniffAttachment(bytes("<script>"))).toBeNull();
  });
});

describe("service request and coupon validation", () => {
  const base = { service: "assembly-installation", title: "Robot", description: "Assemble my robot please", contact_phone: "01012345678", preferred_contact: "whatsapp" };
  it("validates a request", () => {
    expect(serviceRequestSchema.safeParse(base).success).toBe(true);
    expect(serviceRequestSchema.safeParse({ ...base, budget: "-1" }).success).toBe(false);
    expect(serviceRequestSchema.safeParse({ ...base, service: "../x" }).success).toBe(false);
  });
  it("normalises coupon codes", () => {
    expect(couponCodeSchema.parse(" student10 ")).toBe("STUDENT10");
    expect(couponCodeSchema.safeParse("a b").success).toBe(false);
  });
  it("maps database errors to messages", () => {
    const t = getDictionary("en");
    expect(couponError("P0001 COUPON_EXPIRED", t)).toBe(t.coupon.errors.expired);
    expect(couponError("OUT_OF_STOCK:X", t)).toBeNull();
  });
});
