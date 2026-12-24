import { describe, expect, it } from "vitest";
import { buildIndex, describeFile, matchFile } from "@/lib/import/match";
import { groupDuplicates, hamming, phashFromGray } from "@/lib/import/hash";
import { isTruncated } from "@/lib/import/integrity";

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const index = buildIndex([
  { id: id(1), sku: "ENX-EC-001", name_en: "NOT Logic Gate IC", name_ar: "" },
  { id: id(2), sku: "ENX-EC-0011", name_en: "Red LED 5mm", name_ar: "ليد أحمر" },
  { id: id(3), sku: "ENX-SN-001", name_en: "Ultrasonic Sensor", name_ar: "" },
  { id: id(4), sku: "ENX-SN-002", name_en: "Ultrasonic Sensor", name_ar: "" },
]);

describe("matching", () => {
  it("matches a whole SKU only", () => {
    expect(matchFile("x/ENX-EC-001_front.jpg", index)).toMatchObject({ productId: id(1), deterministic: true });
    expect(matchFile("ENX-EC-0011.jpg", index).productId).toBe(id(2));
  });
  it("matches product ids and exact names, including Arabic and gallery folders", () => {
    expect(matchFile(`${id(3)}.png`, index)).toMatchObject({ productId: id(3), confidence: 1 });
    expect(matchFile("ليد أحمر.jpg", index).productId).toBe(id(2));
    expect(matchFile("Product_015_Red_LED_5mm/Red_LED_5mm_02.jpg", index)).toMatchObject({ productId: id(2), deterministic: true });
  });
  it("never decides between ambiguous or conflicting matches", () => {
    expect(matchFile("Ultrasonic Sensor.jpg", index)).toMatchObject({ productId: null, deterministic: false });
    expect(matchFile("ENX-EC-001/Red LED 5mm.jpg", index)).toMatchObject({ productId: null, reason: "Conflicting matches" });
  });
  it("treats similar names as suggestions", () => {
    const m = matchFile("Logic Gate IC NOT type.jpg", index);
    expect(m.deterministic).toBe(false);
    expect(m.suggestions[0].productId).toBe(id(1));
  });
  it("groups gallery files of one product together", () => {
    expect(describeFile("product_7_Red_LED_5mm.jpg").groupKey).toBe(describeFile("Product_015_Red_LED_5mm/Red_LED_5mm_02.jpg").groupKey);
    expect(describeFile("Red LED (2).png")).toMatchObject({ nameHint: "Red LED", sortOrder: 2 });
  });
});

describe("duplicates and integrity", () => {
  it("hashes similar pictures close together and different ones apart", () => {
    const img = (f: (x: number, y: number) => number) => Array.from({ length: 1024 }, (_, i) => f(i % 32, Math.floor(i / 32)));
    const wave = (fx: number, fy: number) => (x: number, y: number) => 128 + 60 * Math.sin((x * fx) / 9 + 1) + 60 * Math.cos((y * fy + x) / 7);
    const a = phashFromGray(img(wave(3, 2)));
    expect(hamming(a, phashFromGray(img((x, y) => wave(3, 2)(x, y) + 4)))).toBeLessThanOrEqual(4);
    expect(hamming(a, phashFromGray(img(wave(1, 5))))).toBeGreaterThan(10);
  });
  it("does not call featureless images look-alikes", () => {
    const g = groupDuplicates([{ id: "a", sha256: "1", phash: "8000000000000000" }, { id: "b", sha256: "2", phash: "8000000000000000" }], 5);
    expect(g.size).toBe(0);
  });
  it("labels exact and visual groups", () => {
    const g = groupDuplicates([
      { id: "a", sha256: "1", phash: "0000000000000000" }, { id: "b", sha256: "1", phash: "0000000000000000" },
      { id: "c", sha256: "2", phash: "ffffffff00000000" }, { id: "d", sha256: "3", phash: "ffffffff00000001" }, { id: "e", sha256: "4", phash: "00ff00ff00ff00ff" },
    ], 5);
    expect([g.get("a")?.kind, g.get("c")?.kind, g.has("e")]).toEqual(["exact", "visual", false]);
  });
  it("detects truncated files", () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0xff, 0xd9]);
    expect(isTruncated(jpeg)).toBe(false);
    expect(isTruncated(jpeg.slice(0, 13))).toBe(true);
  });
});
