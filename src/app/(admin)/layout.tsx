import type { Metadata } from "next";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/inter/latin-700.css";
import "../globals.css";

export const metadata: Metadata = { title: { default: "ElectroNex Admin", template: "%s | ElectroNex Admin" }, robots: { index: false, follow: false, nocache: true } };

export default function AdminRoot({ children }: { children: React.ReactNode }) {
  return (<html lang="en" dir="ltr"><body className="min-h-screen bg-muted">{children}</body></html>);
}
