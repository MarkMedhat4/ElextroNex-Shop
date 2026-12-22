import type { Dictionary } from "./en";
import en from "./en";

// NOTE: Arabic copy should be reviewed by a native speaker before launch.
const ar: Dictionary = {
  brand: { name: "ElectroNex", slogan: "مشاريعك الإلكترونية تبدأ من هنا!", signature: "بواسطة م. مارك مدحت", powered: "Powered by Eng:MarkMedhat" },
  nav: { home: "الرئيسية", products: "المنتجات", categories: "تصنيفات المنتجات", about: "من نحن", cart: "سلة التسوق", favorites: "المفضلة", account: "الحساب", kit: "صمّم مجموعتك", buySell: "شراء وبيع", contact: "اتصل بنا", menu: "القائمة", close: "إغلاق", search: "ابحث عن مكوّن أو كود أو تصنيف…", language: "English" },
  common: { shopNow: "تسوّق الآن", explore: "استكشف المنتجات", viewAll: "عرض الكل", addToCart: "أضف إلى السلة", added: "تمت الإضافة", outOfStock: "غير متوفر", inStock: "متوفر", available: "متاح", sku: "الكود", price: "السعر", qty: "الكمية", total: "الإجمالي", subtotal: "المجموع الفرعي", delivery: "التوصيل", discount: "الخصم", free: "مجاني", remove: "إزالة", save: "حفظ", cancel: "إلغاء", submit: "إرسال", loading: "جارٍ التحميل…", error: "حدث خطأ ما. حاول مرة أخرى.", required: "هذا الحقل مطلوب", egp: "ج.م", back: "رجوع", next: "التالي", noResults: "لا توجد منتجات مطابقة لبحثك.", perUnit: "لكل", sort: "الترتيب", filter: "تصفية", category: "التصنيف", all: "الكل", page: "صفحة", of: "من", previous: "السابق", priceTbc: "السعر قيد التأكيد", status: "الحالة", date: "التاريخ", details: "التفاصيل", download: "تحميل", whatsapp: "تواصل عبر واتساب", signIn: "تسجيل الدخول", signUp: "إنشاء حساب", signOut: "تسجيل الخروج", email: "البريد الإلكتروني", password: "كلمة المرور", fullName: "الاسم الكامل", phone: "الهاتف", confirm: "تأكيد" },
  units: { piece: "قطعة", pack: "عبوة", wire: "سلك", meter: "متر", set: "طقم" },
  sort: { newest: "الأحدث", priceAsc: "السعر: الأقل أولاً", priceDesc: "السعر: الأعلى أولاً", nameAsc: "الاسم: أ–ي" },
  home: {
    eyebrow: "إلكترونيات لطلاب الهندسة",
    heroTitle: "مشاريعك الإلكترونية تبدأ من هنا!",
    heroText: "مكوّنات ولوحات تطوير وحساسات ووحدات لمشاريع الجامعة والتخرج — منظّمة وبأسعار عادلة وتصل إلى كل أنحاء مصر.",
    featured: "منتجات مميّزة", newArrivals: "وصل حديثاً", bestSellers: "الأكثر مبيعاً", categories: "تسوّق حسب التصنيف",
    emptyCatalog: "تتم إضافة المنتجات حالياً. عاود الزيارة قريباً.",
    whyTitle: "لماذا ElectroNex؟",
    why: [
      { t: "كل ما يحتاجه مشروعك", d: "مكوّنات ولوحات وحساسات ووحدات أساسية في مكان واحد." },
      { t: "أسعار مناسبة للطلاب", d: "أسعار عادلة وخصومات خاصة لمجموعات الطلاب." },
      { t: "تجهيز طلبات الفرق", d: "أرسل قائمة المكوّنات وسنجهّز طلبك." },
      { t: "متابعة حتى الاستلام", d: "نتابع معك من لحظة الطلب حتى وصول الشحنة." },
    ],
    kitTitle: "صمّم مجموعتك الخاصة", kitText: "اختر المكوّنات والكميات التي يحتاجها مشروعك ثم أضف المجموعة كاملة إلى السلة.", kitCta: "ابدأ التصميم",
    contactTitle: "اتصل بنا", contactText: "أرسل لنا قائمة مكوّنات مشروعك على واتساب وسنؤكد طلبك سريعاً.",
  },
  products: { title: "المنتجات", results: "نتيجة", filters: "التصفية", inStockOnly: "المتوفر فقط", priceRange: "السعر (ج.م)", min: "الأدنى", max: "الأعلى", apply: "تطبيق", clear: "مسح", related: "منتجات ذات صلة", specs: "المواصفات", description: "الوصف", noDescription: "ستتم إضافة تفاصيل هذا المنتج قريباً.", addFavorite: "أضف إلى المفضلة", removeFavorite: "إزالة من المفضلة", suggestions: "اقتراحات", notFound: "المنتج غير موجود" },
  categoriesPage: { title: "تصنيفات المنتجات", subtitle: "تصفّح الكتالوج حسب التصنيف.", items: "منتج" },
  cart: { title: "سلة التسوق", empty: "سلتك فارغة.", emptyCta: "متابعة التسوق", continue: "متابعة التسوق", checkout: "إتمام الطلب", deliveryNote: "يتم احتساب التوصيل عند إتمام الطلب حسب المحافظة.", changed: "تغيّرت بعض المنتجات منذ إضافتها. الإجماليات أدناه محدّثة.", unavailable: "غير متاح" },
  kit: { title: "صمّم مجموعتك الخاصة", subtitle: "اختر المكوّنات والكميات ثم أضف المجموعة كاملة إلى السلة.", search: "ابحث عن مكوّنات لإضافتها", selected: "مجموعتك", empty: "لم تختر أي مكوّنات بعد.", addKit: "أضف المجموعة كاملة إلى السلة", clear: "مسح المجموعة", add: "إضافة" },
  favorites: { title: "المفضلة", empty: "لا توجد منتجات مفضلة بعد.", loginHint: "تُحفظ المفضلة على هذا الجهاز. سجّل الدخول لمزامنتها مع حسابك." },
  account: {
    title: "حسابي", login: "سجّل الدخول إلى حسابك", register: "أنشئ حسابك", noAccount: "جديد في ElectroNex؟", haveAccount: "لديك حساب بالفعل؟",
    forgot: "نسيت كلمة المرور؟", profile: "الملف الشخصي", addresses: "العناوين المحفوظة", orders: "سجل الطلبات", logout: "تسجيل الخروج", saved: "تم الحفظ",
    orderNo: "الطلب", noOrders: "لا توجد طلبات بعد.", checkEmail: "تحقق من بريدك الإلكتروني لتأكيد الحساب ثم سجّل الدخول.", invalid: "البريد الإلكتروني أو كلمة المرور غير صحيحة.", tooMany: "محاولات كثيرة. انتظر بضع دقائق.",
    addAddress: "إضافة عنوان", defaultAddress: "الافتراضي", label: "الاسم",
  },
  checkout: {
    title: "إتمام الطلب", billing: "بيانات الفاتورة", firstName: "الاسم الأول", lastName: "اسم العائلة", company: "اسم الشركة (اختياري)", country: "الدولة / المنطقة", street: "عنوان الشارع", apartment: "شقة، جناح، وحدة… (اختياري)", city: "المدينة / البلدة", state: "المحافظة", phone: "الهاتف", email: "البريد الإلكتروني", notes: "ملاحظات الطلب (اختياري)", notesPh: "ملاحظات حول طلبك، مثل تعليمات التوصيل.",
    deliveryMethod: "طريقة التوصيل", aramex: "توصيل أرامكس إلى نقطة الاستلام", paymentMethod: "طريقة الدفع", instapay: "إنستا باي", orangeCash: "أورنج كاش",
    review: "راجع طلبك", confirm: "تأكيد الطلب", placing: "جارٍ إرسال الطلب…", summary: "ملخص الطلب", shippingNoticeTitle: "إشعار الشحن", loginRequired: "يرجى تسجيل الدخول لإتمام الطلب.", priceChanged: "تغيّرت الأسعار أو المخزون. يرجى مراجعة السلة.",
    asksAswan: "أسوان: توصيل أرامكس مجاني إلى نقطة الاستلام.",
  },
  payment: {
    title: "أكمل الدفع", placed: "تم تسجيل طلبك", instructions: "حوّل المبلغ الإجمالي بدقة بالطريقة التي اخترتها ثم ارفع لقطة شاشة للتحويل.", recipient: "المستلم", number: "الرقم", amount: "المبلغ المطلوب",
    upload: "ارفع لقطة شاشة الدفع", uploadHint: "PNG أو JPG أو WebP حتى 5 ميجابايت.", uploaded: "تم استلام اللقطة. سنتحقق من الدفع قريباً.", pending: "بانتظار التحقق", approvedMsg: "تم تأكيد الدفع. شكراً لك!", rejectedMsg: "تم رفض الدفع", reason: "السبب", reupload: "ارفع لقطة جديدة",
    statuses: { unpaid: "غير مدفوع", pending_verification: "بانتظار التحقق", paid: "مدفوع", rejected: "مرفوض", refunded: "مسترد" },
  },
  orders: {
    detail: "تفاصيل الطلب", statuses: { pending: "قيد الانتظار", confirmed: "مؤكد", processing: "قيد التجهيز", shipped: "تم الشحن", delivered: "تم التسليم", cancelled: "ملغي" },
    invoice: "تحميل الفاتورة (PDF)", tracking: "رقم التتبع", extraShipping: "رسوم شحن إضافية", acceptExtra: "قبول الرسوم", declineExtra: "رفض", extraNote: "يتطلب طلبك تكلفة شحن إضافية. يرجى التأكيد.",
    placedOn: "تاريخ الطلب", items: "المنتجات", shipTo: "الشحن إلى",
  },
  buySell: {
    title: "شراء وبيع", subtitle: "لم تجد مكوّناً، أو لديك إلكترونيات للبيع؟ أخبرنا.", buyTab: "طلب شراء", sellTab: "طلب بيع",
    productName: "اسم المنتج / المكوّن", quantity: "الكمية", description: "الوصف", contact: "بيانات التواصل (هاتف أو بريد)", university: "الجامعة / الكلية (اختياري)", image: "صورة (اختياري)", images: "صور المنتج", askingPrice: "السعر المطلوب (ج.م)",
    success: "شكراً لك! استلمنا طلبك وسنتواصل معك.", sendBuy: "إرسال طلب الشراء", sendSell: "إرسال طلب البيع",
  },
  about: { title: "عن ElectroNex", p1: "ElectroNex متجر مكوّنات إلكترونية مخصّص لطلاب الهندسة وصنّاع المشاريع في مصر، مع اهتمام خاص بجامعات صعيد مصر.", p2: "أرسل لنا قائمة مكوّنات مشروعك وسنجهّزها لك في عبوات منظّمة وبأسعار تنافسية — من المقاومات المفردة إلى لوحات التطوير والحساسات والوحدات.", founder: "تأسيس وإدارة م. مارك مدحت", values: ["توفير موثوق للمكوّنات الأساسية", "أسعار مناسبة للطلاب وخصومات للمجموعات", "تواصل واضح من الطلب حتى التسليم"] },
  contact: { title: "اتصل بنا", whatsapp: "واتساب", facebook: "فيسبوك", hours: "تواصل معنا في أي وقت عبر واتساب أو فيسبوك." },
  footer: { quickLinks: "روابط سريعة", contactInfo: "بيانات التواصل", language: "اللغة", rights: "جميع الحقوق محفوظة." },
  shippingNotice: en.shippingNotice,
  notFound: { title: "الصفحة غير موجودة", text: "الصفحة التي تبحث عنها غير موجودة.", home: "العودة إلى الرئيسية" },
};
export default ar;
