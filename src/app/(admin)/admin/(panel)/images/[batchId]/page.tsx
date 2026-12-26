import { notFound } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { AdminTitle } from "@/components/admin/ui";
import { ButtonLink } from "@/components/ui/button";
import { Workspace } from "@/components/admin/import/workspace";

export const metadata = { title: "Import batch" };

export default async function BatchPage({ params }: PageProps<"/admin/images/[batchId]">) {
  await requireAdmin("catalog");
  const { batchId } = await params;
  if (!z.uuid().safeParse(batchId).success) notFound();
  const { data } = await createAdminClient().from("import_batches").select("name,config").eq("id", batchId).maybeSingle();
  if (!data) notFound();
  return (
    <>
      <AdminTitle title={data.name} action={<ButtonLink href="/admin/images" variant="outline" size="sm">All imports</ButtonLink>} />
      <Workspace batchId={batchId} config={data.config} />
    </>
  );
}
