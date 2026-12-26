import type { Dictionary } from "@/lib/i18n";

const KEYS: Record<string, keyof Dictionary["coupon"]["errors"]> = {
  COUPON_INVALID: "invalid", COUPON_EXPIRED: "expired", COUPON_MIN_SUBTOTAL: "minSubtotal",
  COUPON_MIN_ITEMS: "minItems", COUPON_USED_UP: "usedUp", COUPON_ALREADY_USED: "alreadyUsed",
};
/** Turns a database error into a customer message, or null if it is not about the code. */
export function couponError(message: string, t: Dictionary): string | null {
  const found = message.match(/COUPON_[A-Z_]+/)?.[0];
  return found ? t.coupon.errors[KEYS[found] ?? "invalid"] : null;
}
