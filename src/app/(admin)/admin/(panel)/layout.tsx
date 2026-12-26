import Image from "next/image";
import Link from "next/link";
import { BarChart3, ClipboardList, Cog, FolderTree, Images, Inbox, Package, ScrollText, Settings, ShieldCheck, ShoppingBag, TicketPercent, TrendingUp, Users, Warehouse, Wrench } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { can, type Capability } from "@/lib/admin-roles";
import { adminLogout } from "@/app/actions/admin-auth";
import { Button } from "@/components/ui/button";

const nav: { href: string; label: string; icon: typeof BarChart3; cap?: Capability }[] = [
  { href: "/admin", label: "Overview", icon: BarChart3 },
  { href: "/admin/orders", label: "Orders", icon: ShoppingBag, cap: "orders" },
  { href: "/admin/service-requests", label: "Service requests", icon: Wrench, cap: "requests" },
  { href: "/admin/requests", label: "Buy & Sell", icon: Inbox, cap: "requests" },
  { href: "/admin/products", label: "Products", icon: Package, cap: "catalog" },
  { href: "/admin/images", label: "Images", icon: Images, cap: "catalog" },
  { href: "/admin/categories", label: "Categories", icon: FolderTree, cap: "catalog" },
  { href: "/admin/inventory", label: "Inventory", icon: Warehouse, cap: "inventory" },
  { href: "/admin/services", label: "Services", icon: Cog, cap: "catalog" },
  { href: "/admin/coupons", label: "Coupons", icon: TicketPercent, cap: "coupons" },
  { href: "/admin/customers", label: "Customers", icon: Users, cap: "customers" },
  { href: "/admin/analytics", label: "Analytics", icon: TrendingUp, cap: "analytics" },
  { href: "/admin/settings", label: "Settings", icon: Settings, cap: "settings" },
  { href: "/admin/team", label: "Team", icon: ShieldCheck, cap: "admins" },
  { href: "/admin/audit", label: "Audit logs", icon: ScrollText, cap: "audit" },
];

export const dynamic = "force-dynamic"; // always rendered per request: never cache admin screens

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin(); // server-side authorization on every admin render
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="border-b border-border bg-white lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto lg:border-e lg:border-b-0">
        <div className="flex items-center gap-3 p-4"><Image src="/logo.png" alt="ElectroNex" width={302} height={253} className="h-12 w-auto rounded-md" /><span className="text-xs font-semibold text-muted-foreground"><ClipboardList className="mb-0.5 inline size-3.5" /> Admin</span></div>
        <nav aria-label="Admin" className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:overflow-visible">
          {nav.filter((n) => !n.cap || can(admin.role, n.cap)).map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} className="flex shrink-0 items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-navy hover:bg-sky-100"><Icon size={18} aria-hidden />{label}</Link>
          ))}
        </nav>
        <form action={adminLogout} className="p-3"><Button variant="outline" size="sm" className="w-full">Sign out</Button></form>
      </aside>
      <main className="min-w-0 p-4 md:p-8">{children}</main>
    </div>
  );
}
