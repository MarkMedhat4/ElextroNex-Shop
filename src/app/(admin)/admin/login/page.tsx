import Image from "next/image";
import { redirect } from "next/navigation";
import { getUser, isAdminUser } from "@/lib/auth";
import { AdminLoginForm } from "@/components/admin/login-form";

export default async function AdminLoginPage() {
  const u = await getUser();
  if (u && (await isAdminUser(u.id))) redirect("/admin");
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-white p-8 shadow-pop">
        <Image src="/logo.png" alt="ElectroNex" width={302} height={253} className="mx-auto mb-6 h-24 w-auto rounded-lg" priority />
        <h1 className="mb-6 text-center text-xl font-bold text-navy">Admin sign in</h1>
        <AdminLoginForm />
      </div>
    </main>
  );
}
