import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { createDailyTemplate, listDailyTemplates } from "@/lib/daily-tasks";
import { ensureFounderSchema } from "@/lib/founder-schema";
import { bad, fail } from "@/lib/route";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  title: z.string().trim().min(1, "Write the repeating task").max(240),
  detail: z.string().trim().max(4000).optional(),
  category: z.string().trim().optional(),
  priority: z.string().trim().optional(),
  active: z.boolean().optional(),
});

export async function GET() {
  try {
    const user = await requireAdmin();
    await ensureFounderSchema();
    return NextResponse.json({ templates: await listDailyTemplates(user) });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireAdmin();
    await ensureFounderSchema();
    const parsed = createSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return bad(parsed.error.issues[0]?.message || "Invalid repeating task");
    const template = await createDailyTemplate(user, parsed.data);
    return NextResponse.json({ template }, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}
