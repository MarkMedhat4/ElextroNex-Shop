import Image from "next/image";
import Link from "next/link";
import { BarChart3, ClipboardList, FolderTree, Inbox, Package, Settings, ShoppingBag, Users, ScrollText, Images } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { adminLogout } from "@/app/actions/admin-auth";
import { Button } from "@/components/ui/button";

const nav = [
  { href: "/admin", label: "Overview", icon: BarChart3 }, { href: "/admin/orders", label: "Orders", icon: ShoppingBag },
  { href: "/admin/products", label: "Products", icon: Package }, { href: "/admin/images", label: "Images", icon: Images }, { href: "/admin/categories", label: "Categories", icon: FolderTree },
  { href: "/admin/customers", label: "Customers", icon: Users }, { href: "/admin/requests", label: "Buy & Sell", icon: Inbox },
  { href: "/admin/settings", label: "Settings", icon: Settings }, { href: "/admin/audit", label: "Audit logs", icon: ScrollText },
];

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin(); // server-side authorization on every admin render
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="border-b border-border bg-white lg:sticky lg:top-0 lg:h-screen lg:border-e lg:border-b-0">
        <div className="flex items-center gap-3 p-4"><Image src="/logo.png" alt="ElectroNex" width={302} height={253} className="h-12 w-auto rounded-md" /><span className="text-xs font-semibold text-muted-foreground"><ClipboardList className="mb-0.5 inline size-3.5" /> Admin</span></div>
        <nav aria-label="Admin" className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:overflow-visible">
          {nav.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} className="flex shrink-0 items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-navy hover:bg-sky-100"><Icon size={18} aria-hidden />{label}</Link>
          ))}
        </nav>
        <form action={adminLogout} className="hidden p-3 lg:block"><Button variant="outline" size="sm" className="w-full">Sign out</Button></form>
      </aside>
      <main className="min-w-0 p-4 md:p-8">{children}</main>
    </div>
  );
}
