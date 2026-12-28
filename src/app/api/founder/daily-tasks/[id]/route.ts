import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { deleteDailyTemplate, updateDailyTemplate } from "@/lib/daily-tasks";
import { ensureFounderSchema } from "@/lib/founder-schema";
import { bad, fail } from "@/lib/route";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
  title: z.string().trim().min(1).max(240).optional(),
  detail: z.string().trim().max(4000).optional(),
  category: z.string().trim().optional(),
  priority: z.string().trim().optional(),
  dueTime: z.string().trim().max(5).optional(),
  active: z.boolean().optional(),
});

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAdmin();
    await ensureFounderSchema();
    const parsed = patchSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return bad(parsed.error.issues[0]?.message || "Invalid repeating task");
    const template = await updateDailyTemplate(user, (await ctx.params).id, parsed.data);
    return NextResponse.json({ template });
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAdmin();
    await ensureFounderSchema();
    await deleteDailyTemplate(user, (await ctx.params).id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return fail(error);
  }
}
