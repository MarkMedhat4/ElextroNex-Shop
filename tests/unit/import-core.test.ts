import { describe, expect, it } from "vitest";
import { categorize, matchExisting, nameNeedsReview, parsePath, skuFor, slugFor } from "../../scripts/lib/import-core";

describe("import-core", () => {
  it("parses gallery and main paths", () => {
    expect(parsePath("RAM\\Product-Galleries\\Product_015_Arduino Uno\\Arduino Uno_02.jpg")).toMatchObject({ productNo: 15, kind: "gallery", order: 2, nameHint: "Arduino Uno" });
    expect(parsePath("All-Products/product_2833_Servo SG90.png")).toMatchObject({ productNo: 2833, kind: "main" });
    expect(parsePath("random.jpg").productNo).toBeNull();
  });
  it("categorizes and flags unknown", () => {
    expect(categorize("Arduino Uno R3")).toBe("microcontrollers-boards");
    expect(categorize("SG90 Servo Motor")).toBe("motors-actuators");
    expect(categorize("Zzz thing")).toBeNull();
  });
  it("matches existing products", () => {
    const ex = [{ sku: "A", slug: "a", name_en: "Arduino Uno R3" }];
    expect(matchExisting("arduino uno r3", ex).kind).toBe("exact");
    expect(matchExisting("Totally different", ex).kind).toBe("none");
  });
  it("builds skus/slugs and flags bad names", () => {
    expect(skuFor(7)).toBe("ENX-IMG-00007");
    expect(slugFor("LM7805®", 9)).toBe("lm7805-9");
    expect(nameNeedsReview("12")).toBe(true);
  });
});

import { passwordProblems } from "../../scripts/create-admin";
describe("create-admin password policy", () => {
  it("rejects weak and accepts strong", () => {
    expect(passwordProblems("short").length).toBeGreaterThan(2);
    expect(passwordProblems("Str0ng!Passphrase#1")).toEqual([]);
  });
});
