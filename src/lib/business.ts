/** Public business facts supplied by the owner. */
export const BUSINESS = {
  name: "ElectroNex",
  founder: "Eng. Mark Medhat",
  whatsappE164: "201097290636",
  whatsappDisplay: "+20 109 729 0636",
  whatsappUrl: "https://wa.me/201097290636",
  facebookUrl: "https://www.facebook.com/share/1Hn4EXp5Qg/",
  payment: { recipientEn: "Eng. Mark Medhat", recipientAr: "مهندس مارك مدحت", number: "+201220085313" },
} as const;

export const whatsappLink = (text: string) => `${BUSINESS.whatsappUrl}?text=${encodeURIComponent(text)}`;
