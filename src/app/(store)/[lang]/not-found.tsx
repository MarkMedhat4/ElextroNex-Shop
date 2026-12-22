import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/section";

export default function NotFound() {
  return (
    <Container className="py-24 text-center">
      <p className="text-6xl font-bold text-sky">404</p>
      <h1 className="mt-4 text-2xl font-bold text-navy">Page not found · الصفحة غير موجودة</h1>
      <div className="mt-8 flex justify-center gap-3"><ButtonLink href="/en">Home</ButtonLink><ButtonLink href="/ar" variant="outline">الرئيسية</ButtonLink></div>
    </Container>
  );
}
