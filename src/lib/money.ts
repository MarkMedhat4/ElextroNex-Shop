/** All money is stored as integer piastres (1 EGP = 100 piastres). */
export const toPiastres = (egp: number): number => Math.round(egp * 100);

export function formatEgp(cents: number, locale: "en" | "ar" = "en"): string {
  const egp = cents / 100;
  const hasFraction = cents % 100 !== 0;
  const n = new Intl.NumberFormat(locale === "ar" ? "ar-EG-u-nu-latn" : "en-EG", {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(egp);
  return locale === "ar" ? `${n} ج.م` : `${n} EGP`;
}
