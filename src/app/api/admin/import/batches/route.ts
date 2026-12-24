import { z } from "zod";
import { audit } from "@/lib/security";
import { configSchema } from "@/lib/import/config";
import { adminApi, must } from "@/lib/import/server";

const body = z.object({ name: z.string().trim().min(1).max(120), config: configSchema });

export function POST(req: Request) {
  return adminApi(req, body, async ({ db, adminId, body }) => {
    const row = must(await db.from("import_batches").insert({ name: body.name, config: body.config, created_by: adminId }).select("id").single())!;
    await audit(adminId, "import.batch.create", "import_batch", row.id, { name: body.name });
    return { id: row.id };
  });
}
