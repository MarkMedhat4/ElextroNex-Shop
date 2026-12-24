/* eslint-disable @next/next/no-img-element -- admin-only list of storage images */
import { manageImage } from "@/app/actions/admin-images";
import { Button } from "@/components/ui/button";
import { productImageUrl } from "@/lib/shop/types";

export function ProductImages({ productId, main, images }: { productId: string; main: string | null; images: { id: string; storage_path: string; sort_order: number }[] }) {
  if (!images.length) return <p className="text-sm text-muted-foreground">No images yet. Add them here or with the image importer.</p>;
  return (
    <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {images.map((i) => (
        <li key={i.id} className="rounded-xl border border-border bg-white p-3 shadow-card">
          <img src={productImageUrl(i.storage_path) ?? ""} alt="Product" loading="lazy" className="h-32 w-full object-contain" />
          <form action={manageImage} className="mt-2 flex flex-wrap items-center gap-1 text-xs">
            <input type="hidden" name="productId" value={productId} /><input type="hidden" name="imageId" value={i.id} />
            <label className="flex items-center gap-1">Order<input name="order" type="number" min={0} max={999} defaultValue={i.sort_order} className="h-8 w-16 rounded border border-border px-2" /></label>
            <Button size="sm" variant="ghost" name="op" value="order">Save</Button>
            {main === i.storage_path ? <span className="font-semibold text-success">Primary</span> : <Button size="sm" variant="outline" name="op" value="primary">Make primary</Button>}
            <details className="w-full"><summary className="cursor-pointer text-danger">Remove…</summary>
              <p className="my-1 text-muted-foreground">Unlinks it from this product. The stored file is kept.</p>
              <Button size="sm" variant="danger" name="op" value="unlink">Confirm remove</Button>
            </details>
          </form>
        </li>
      ))}
    </ul>
  );
}
