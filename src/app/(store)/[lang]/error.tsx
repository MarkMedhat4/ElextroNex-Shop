"use client";
import { Container } from "@/components/ui/section";
import { Button } from "@/components/ui/button";

export default function StoreError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <Container className="py-24 text-center">
      <h1 className="text-2xl font-bold text-navy">Something went wrong · حدث خطأ ما</h1>
      <p className="mx-auto mt-3 max-w-md text-muted-foreground">Please try again in a moment. · حاول مرة أخرى بعد قليل.</p>
      <Button className="mt-8" onClick={reset}>Try again · إعادة المحاولة</Button>
    </Container>
  );
}
