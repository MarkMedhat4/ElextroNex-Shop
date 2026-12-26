export interface Service {
  id: string | null; slug: string; icon: string; sort_order: number; starting_price_cents: number | null;
  name_en: string; name_ar: string; summary_en: string; summary_ar: string; description_en: string; description_ar: string;
  features_en: string[]; features_ar: string[]; is_active?: boolean;
}

/** Request statuses. Labels live in the database (service_statuses) and can be edited by the owner. */
export const SERVICE_STATUSES = [
  { code: "new_request", label_en: "New Request", label_ar: "طلب جديد" },
  { code: "under_review", label_en: "Under Review", label_ar: "قيد المراجعة" },
  { code: "waiting_for_customer", label_en: "Waiting for Customer Information", label_ar: "بانتظار معلومات من العميل" },
  { code: "quotation_sent", label_en: "Quotation Sent", label_ar: "تم إرسال عرض السعر" },
  { code: "awaiting_approval", label_en: "Awaiting Approval", label_ar: "بانتظار الموافقة" },
  { code: "approved", label_en: "Approved", label_ar: "تمت الموافقة" },
  { code: "in_progress", label_en: "In Progress", label_ar: "قيد التنفيذ" },
  { code: "testing", label_en: "Testing", label_ar: "قيد الاختبار" },
  { code: "completed", label_en: "Completed", label_ar: "مكتمل" },
  { code: "delivered", label_en: "Delivered", label_ar: "تم التسليم" },
  { code: "cancelled", label_en: "Cancelled", label_ar: "ملغي" },
] as const;
export type StatusLabel = { code: string; label_en: string; label_ar: string };

/** Statuses in which the customer may still cancel their own request. */
export const CUSTOMER_CANCELLABLE = ["new_request", "under_review", "waiting_for_customer", "quotation_sent", "awaiting_approval"];
export const CLOSED_STATUSES = ["completed", "delivered", "cancelled"];

export const MAX_ATTACHMENT_BYTES = 4 * 1024 * 1024; // Vercel rejects request bodies over 4.5 MB
export const MAX_ATTACHMENTS = 5;

export const statusText = (list: readonly StatusLabel[], code: string, lang: "en" | "ar") => {
  const s = list.find((x) => x.code === code);
  return s ? (lang === "ar" ? s.label_ar : s.label_en) : code;
};
