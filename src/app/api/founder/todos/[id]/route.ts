import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin, requireAdminOrIngest } from "@/lib/auth";
import { isISODate } from "@/lib/dates";
import { deleteFounderTodo, updateFounderTodo } from "@/lib/founder";
import { bad, fail } from "@/lib/route";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
  title: z.string().trim().min(1).max(240).optional(),
  detail: z.string().trim().max(4000).optional(),
  category: z.string().trim().optional(),
  priority: z.string().trim().optional(),
  status: z.string().trim().optional(),
  dueDate: z
    .string()
    .trim()
    .refine((value) => isISODate(value), "Use a YYYY-MM-DD date")
    .nullable()
    .optional(),
  dueTime: z.string().trim().max(5).nullable().optional(),
  linkedUserId: z.string().trim().min(1).nullable().optional(),
});

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAdminOrIngest(req.headers.get("authorization"));
    const parsed = patchSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return bad(parsed.error.issues[0]?.message || "Invalid task");
    const todo = await updateFounderTodo(user, (await ctx.params).id, parsed.data);
    return NextResponse.json({ todo });
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAdmin();
    await deleteFounderTodo(user, (await ctx.params).id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return fail(error);
  }
}
