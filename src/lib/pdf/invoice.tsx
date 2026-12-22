import path from "node:path";
import fs from "node:fs";
import React from "react";
import { Document, Font, Image, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { BUSINESS } from "@/lib/business";
import { formatEgp } from "@/lib/money";
import { getDictionary } from "@/lib/i18n";
import en from "@/lib/i18n/en";
import type { Locale } from "@/lib/i18n/config";

const root = process.cwd();
Font.register({ family: "Cairo", fonts: [{ src: path.join(root, "assets/fonts/Cairo_400Regular.ttf"), fontWeight: 400 }, { src: path.join(root, "assets/fonts/Cairo_700Bold.ttf"), fontWeight: 700 }] });
Font.registerHyphenationCallback((w) => [w]);

export interface InvoiceData {
  order: { order_no: string; created_at: string; status: string; payment_status: string; payment_method: string; first_name: string; last_name: string; company: string | null; phone: string; email: string; street: string; apartment: string | null; city: string; governorate: string; country: string; subtotal_cents: number; discount_cents: number; shipping_cents: number; extra_shipping_cents: number; extra_shipping_status: string; total_cents: number };
  items: { sku: string; name_en: string; name_ar: string; unit_price_cents: number; quantity: number; line_total_cents: number }[];
}

const NAVY = "#0b2a5b", SKY = "#5ba4e6", BORDER = "#dbe4f0";
const s = StyleSheet.create({
  page: { padding: 36, fontFamily: "Cairo", fontSize: 10, color: "#0b1b3a" },
  head: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderBottom: `2 solid ${SKY}`, paddingBottom: 12, marginBottom: 14 },
  logo: { width: 84, height: 70 },
  h1: { fontSize: 20, fontWeight: 700, color: NAVY },
  muted: { color: "#4b5b75" },
  box: { border: `1 solid ${BORDER}`, borderRadius: 6, padding: 10, marginBottom: 10 },
  row: { flexDirection: "row" },
  th: { backgroundColor: NAVY, color: "#fff", padding: 6, fontWeight: 700 },
  td: { padding: 6, borderBottom: `1 solid ${BORDER}` },
  notice: { backgroundColor: "#fff7e0", border: "1 solid #f5b83d", borderRadius: 6, padding: 10, marginTop: 12 },
});

const label = (lang: Locale) => lang === "ar"
  ? { invoice: "فاتورة", orderNo: "رقم الطلب", date: "التاريخ", customer: "بيانات العميل", billing: "عنوان الفاتورة", delivery: "عنوان التوصيل", product: "المنتج", sku: "الكود", qty: "الكمية", unit: "سعر الوحدة", total: "الإجمالي", subtotal: "المجموع الفرعي", discount: "الخصم", shipping: "رسوم التوصيل", extra: "رسوم شحن إضافية", grand: "الإجمالي النهائي", method: "طريقة الدفع", pay: "حالة الدفع", status: "حالة الطلب", whatsapp: "واتساب", notice: "إشعار الشحن", phone: "الهاتف", email: "البريد" }
  : { invoice: "INVOICE", orderNo: "Order No.", date: "Date", customer: "Customer", billing: "Billing address", delivery: "Delivery address", product: "Product", sku: "SKU", qty: "Qty", unit: "Unit price", total: "Total", subtotal: "Subtotal", discount: "Discounts", shipping: "Delivery fee", extra: "Additional shipping", grand: "Grand total", method: "Payment method", pay: "Payment status", status: "Order status", whatsapp: "WhatsApp", notice: "Shipping notice", phone: "Phone", email: "Email" };

function InvoiceDoc({ data, lang }: { data: InvoiceData; lang: Locale }) {
  const t = getDictionary(lang); const L = label(lang); const o = data.order; const rtl = lang === "ar";
  const dir = rtl ? "row-reverse" : "row";
  const align = rtl ? "right" : "left";
  const m = (c: number) => formatEgp(c, lang);
  const addr = [o.street, o.apartment, o.city, o.governorate, o.country].filter(Boolean).join(rtl ? "، " : ", ");
  const logoPath = path.join(root, "public/logo.png");
  const cols = { name: 0.42, sku: 0.17, qty: 0.1, unit: 0.15, total: 0.16 };
  const cell = (w: number, extra = {}) => ({ width: `${w * 100}%`, textAlign: align as "left" | "right", ...extra });
  const orderStatus = (t.orders.statuses as Record<string, string>)[o.status] ?? o.status;
  const payStatus = (t.payment.statuses as Record<string, string>)[o.payment_status] ?? o.payment_status;
  const method = o.payment_method === "instapay" ? t.checkout.instapay : t.checkout.orangeCash;
  const kv = (k: string, v: string) => (<View style={{ flexDirection: dir, justifyContent: "space-between", marginBottom: 3 }}><Text style={s.muted}>{k}</Text><Text>{v}</Text></View>);
  return (
    <Document title={`${BUSINESS.name} ${o.order_no}`} author={BUSINESS.name}>
      <Page size="A4" style={s.page}>
        <View style={[s.head, { flexDirection: dir }]}>
          <View style={{ flexDirection: dir, alignItems: "center", gap: 10 }}>
            {/* react-pdf Image has no alt prop */}
            {/* eslint-disable-next-line jsx-a11y/alt-text */}
            <Image src={fs.readFileSync(logoPath)} style={s.logo} />
            <View><Text style={s.h1}>{BUSINESS.name}</Text><Text style={s.muted}>{t.brand.slogan}</Text></View>
          </View>
          <View style={{ alignItems: rtl ? "flex-start" : "flex-end" }}><Text style={s.h1}>{L.invoice}</Text><Text>{L.orderNo}: {o.order_no}</Text><Text style={s.muted}>{L.date}: {new Date(o.created_at).toLocaleDateString("en-GB")}</Text></View>
        </View>

        <View style={{ flexDirection: dir, gap: 10 }}>
          <View style={[s.box, { flex: 1 }]}>
            <Text style={{ fontWeight: 700, marginBottom: 4, textAlign: align }}>{L.customer}</Text>
            <Text style={{ textAlign: align }}>{o.first_name} {o.last_name}{o.company ? ` — ${o.company}` : ""}</Text>
            <Text style={{ textAlign: align }}>{L.phone}: {o.phone}</Text>
            <Text style={{ textAlign: align }}>{L.email}: {o.email}</Text>
          </View>
          <View style={[s.box, { flex: 1 }]}>
            <Text style={{ fontWeight: 700, marginBottom: 4, textAlign: align }}>{L.billing} / {L.delivery}</Text>
            <Text style={{ textAlign: align }}>{addr}</Text>
          </View>
        </View>

        <View style={{ flexDirection: dir }}>
          <Text style={[s.th, cell(cols.name)]}>{L.product}</Text><Text style={[s.th, cell(cols.sku)]}>{L.sku}</Text><Text style={[s.th, cell(cols.qty)]}>{L.qty}</Text><Text style={[s.th, cell(cols.unit)]}>{L.unit}</Text><Text style={[s.th, cell(cols.total)]}>{L.total}</Text>
        </View>
        {data.items.map((it) => (
          <View key={it.sku + it.name_en} style={{ flexDirection: dir }} wrap={false}>
            <Text style={[s.td, cell(cols.name)]}>{rtl && it.name_ar ? it.name_ar : it.name_en}</Text><Text style={[s.td, cell(cols.sku)]}>{it.sku}</Text><Text style={[s.td, cell(cols.qty)]}>{it.quantity}</Text><Text style={[s.td, cell(cols.unit)]}>{m(it.unit_price_cents)}</Text><Text style={[s.td, cell(cols.total)]}>{m(it.line_total_cents)}</Text>
          </View>
        ))}

        <View style={{ flexDirection: dir, justifyContent: "space-between", marginTop: 14, gap: 16 }}>
          <View style={[s.box, { flex: 1 }]}>{kv(L.method, method)}{kv(L.pay, payStatus)}{kv(L.status, orderStatus)}{kv(L.whatsapp, BUSINESS.whatsappDisplay)}</View>
          <View style={[s.box, { flex: 1 }]}>
            {kv(L.subtotal, m(o.subtotal_cents))}{kv(L.discount, m(o.discount_cents))}
            {kv(L.shipping, o.shipping_cents === 0 ? t.common.free : m(o.shipping_cents))}
            {o.extra_shipping_status === "accepted" && kv(L.extra, m(o.extra_shipping_cents))}
            <View style={{ flexDirection: dir, justifyContent: "space-between", borderTop: `1 solid ${BORDER}`, paddingTop: 5, marginTop: 3 }}><Text style={{ fontWeight: 700, color: NAVY }}>{L.grand}</Text><Text style={{ fontWeight: 700, color: NAVY, fontSize: 12 }}>{m(o.total_cents)}</Text></View>
          </View>
        </View>

        <View style={s.notice} wrap={false}>
          <Text style={{ fontWeight: 700, textAlign: "right", marginBottom: 3 }}>{"إشعار الشحن"}</Text>
          {en.shippingNotice.split("\n").map((line, i) => <Text key={i} style={{ textAlign: "right", lineHeight: 1.5 }}>{line}</Text>)}
        </View>
        <Text style={{ textAlign: "center", marginTop: 14, color: SKY }} fixed>{BUSINESS.name} — {t.brand.slogan} — {t.brand.signature}</Text>
      </Page>
    </Document>
  );
}

export async function renderInvoice(data: InvoiceData, lang: Locale): Promise<Buffer> {
  return renderToBuffer(<InvoiceDoc data={data} lang={lang} />);
}
