/** Pure name parsing, categorising and matching helpers shared by the CLI importer and the admin importer. */
export interface ScannedFile {
  abs: string; rel: string; ext: string;
  productNo: number | null; nameHint: string | null; kind: "main" | "gallery" | "unknown"; order: number;
}

/** Parses Drive-style names: `product_2833_Name.jpg` (All-Products) and `Product_015_Name/Name_02.jpg` (Galleries). */
export function parsePath(rel: string): Omit<ScannedFile, "abs" | "rel" | "ext"> {
  const parts = rel.split(/[\\/]/);
  const file = parts[parts.length - 1];
  const base = file.replace(/\.[^.]+$/, "");
  const folder = parts.length > 1 ? parts[parts.length - 2] : "";
  const fm = /^product_(\d+)_(.+)$/i.exec(base);
  const gm = /^product_(\d+)_(.+)$/i.exec(folder);
  const inAll = parts.some((p) => /^all[-_ ]?products$/i.test(p));
  if (gm) {
    const om = /_(\d{1,3})$/.exec(base);
    return { productNo: Number(gm[1]), nameHint: gm[2].trim(), kind: "gallery", order: om ? Number(om[1]) : 99 };
  }
  if (fm && (inAll || parts.length === 1 || !gm)) return { productNo: Number(fm[1]), nameHint: fm[2].trim(), kind: "main", order: 0 };
  return { productNo: null, nameHint: null, kind: "unknown", order: 99 };
}

export function slugify(s: string): string {
  return s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/®|™|©/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}
export const norm = (s: string) => s.toLowerCase().replace(/[®™©]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
export const tokens = (s: string) => new Set(norm(s).split(" ").filter((t) => t.length > 1));
export function jaccard(a: string, b: string): number {
  const A = tokens(a), B = tokens(b);
  if (!A.size || !B.size) return 0;
  let i = 0; A.forEach((t) => B.has(t) && i++);
  return i / (A.size + B.size - i);
}

/** Keyword categorizer onto the 10 official categories. Unknown => null (flagged for manual review). */
const RULES: [string, RegExp][] = [
  ["microcontrollers-boards", /\b(arduino|esp32|esp8266|raspberry pi|stm32|atmega|attiny|pic1\d|tiva|launchpad|development board|dev board|nodemcu|teensy|jetson|fpga|microcontroller)\b/i],
  ["sensors", /\b(sensor|ldr|thermistor|pir|ultrasonic|gyro|accelerometer|load cell|flow meter|hall|encoder|ntc|ds18b20|dht\d+|mq-?\d)\b/i],
  ["motors-actuators", /\b(motor|servo|stepper|pump|solenoid|actuator|gearbox|fan|valve)\b/i],
  ["modules-displays", /\b(lcd|oled|display|tft|bluetooth|wifi|wi-fi|rfid|nfc|gsm|gps|module|rtc|usb to ttl|uart|7-?segment|led matrix|shield|driver board|converter board)\b/i],
  ["power-supply", /\b(adapter|adaptor|power supply|battery|charger|buck|boost|regulator module|power bank|cr20\d\d|li-?ion|lipo)\b/i],
  ["wires-connectors", /\b(wire|cable|jumper|connector|header|terminal|socket plug|jack|plug|dupont|jst|banana|crocodile|clip)\b/i],
  ["prototyping-assembly", /\b(breadboard|vero|pcb|stripboard|solder|ic socket|standoff|screw|nut|heat ?shrink|crystal|enclosure|box|tool|plier|cutter|stripper|screwdriver|multimeter|tweezer|soldering)\b/i],
  ["calibration-materials", /\b(calibration|buffer solution|ph buffer|standard solution)\b/i],
  ["robotics-kits", /\b(robot|robotic|kit|chassis|rover|drone|quadcopter|smart car)\b/i],
  ["electronic-components", /\b(resistor|capacitor|diode|transistor|mosfet|led|ic\b|\d{2,4}[a-z]{0,2}\d{2,3}|relay|switch|button|buzzer|potentiometer|inductor|fuse|optocoupler|triac|thyristor|timer|op-?amp|gate|regulator|zener|bridge rectifier)\b/i],
];
export function categorize(name: string): string | null {
  for (const [slug, re] of RULES) if (re.test(name)) return slug;
  return null;
}

export interface CatalogRow { sku: string; slug: string; name_en: string }
export interface MatchResult { kind: "exact" | "possible" | "none"; sku?: string; score: number }
export function matchExisting(name: string, existing: CatalogRow[]): MatchResult {
  const n = norm(name);
  let best: { sku: string; score: number } | null = null;
  for (const e of existing) {
    if (norm(e.name_en) === n) return { kind: "exact", sku: e.sku, score: 1 };
    const s = jaccard(name, e.name_en);
    if (!best || s > best.score) best = { sku: e.sku, score: s };
  }
  return best && best.score >= 0.8 ? { kind: "possible", sku: best.sku, score: best.score } : { kind: "none", score: best?.score ?? 0 };
}

/** Names that are too short / generic / mostly numeric need a human look. */
export function nameNeedsReview(name: string): boolean {
  const n = norm(name);
  return n.length < 4 || !/[a-z]{3}/.test(n) || /^(untitled|image|img|photo|product)\b/.test(n);
}

export const skuFor = (productNo: number) => `ENX-IMG-${String(productNo).padStart(5, "0")}`;
export const slugFor = (name: string, productNo: number) => `${slugify(name) || "product"}-${productNo}`;
