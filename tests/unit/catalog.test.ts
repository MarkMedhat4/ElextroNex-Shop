import { describe, expect, it } from "vitest";
import catalog from "../../data/approved-catalog.json";

type P = { sku: string; slug: string; name_en: string; price_cents: number | null; unit: string; pack_size: number | null; category: string };
const products = catalog.products as P[];
const price = (name: string) => products.find((p) => p.name_en === name)?.price_cents;

describe("approved catalog matches the owner's price list", () => {
  it("has 10 categories and unique SKUs / slugs", () => {
    expect(catalog.categories).toHaveLength(10);
    expect(new Set(products.map((p) => p.sku)).size).toBe(products.length);
    expect(new Set(products.map((p) => p.slug)).size).toBe(products.length);
  });
  it("logic gates are 20 EGP each", () => {
    const gates = products.filter((p) => p.name_en.includes("Logic Gate"));
    expect(gates).toHaveLength(7);
    gates.forEach((g) => expect(g.price_cents).toBe(2000));
  });
  it("keeps package vs unit prices accurate", () => {
    const res = products.find((p) => p.name_en.startsWith("Resistor"))!;
    expect(res).toMatchObject({ price_cents: 100, unit: "pack", pack_size: 10 });
    const jumpers = products.filter((p) => p.name_en.startsWith("Jumper Wire"));
    expect(jumpers).toHaveLength(9);
    jumpers.forEach((j) => expect(j).toMatchObject({ price_cents: 100, unit: "wire" }));
    expect(products.find((p) => p.name_en.startsWith("PVC Tube"))).toMatchObject({ price_cents: 4000, unit: "meter" });
    expect(products.find((p) => p.name_en.startsWith("Silicone Wire"))).toMatchObject({ price_cents: 5000, unit: "meter" });
  });
  it("spot-checks approved prices", () => {
    expect(price("ESP32 Development Board")).toBe(30000);
    expect(price("Arduino Uno R3")).toBe(50000);
    expect(price("Tiva C LaunchPad TM4C123GXL")).toBe(300000);
    expect(price("PHR-2 JST-PH Connector with Cable")).toBe(375);
    expect(price("MOSFET")).toBe(5000);
    expect(price("5V Adapter")).toBe(10000);
  });
  it("the one product without an approved price has none (stays draft)", () => {
    const unpriced = products.filter((p) => p.price_cents === null);
    expect(unpriced.map((p) => p.name_en)).toEqual(["M3 Screw + Nut (10 Pieces)"]);
  });
});
