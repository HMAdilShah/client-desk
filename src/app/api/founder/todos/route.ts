import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { isISODate } from "@/lib/dates";
import { createFounderTodo, listFounderTodos } from "@/lib/founder";
import { bad, fail } from "@/lib/route";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  title: z.string().trim().min(1, "Write the task").max(240),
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
  linkedUserId: z.string().trim().min(1).nullable().optional(),
});

export async function GET() {
  try {
    const user = await requireAdmin();
    return NextResponse.json({ todos: await listFounderTodos(user) });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireAdmin();
    const parsed = createSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return bad(parsed.error.issues[0]?.message || "Invalid task");
    const todo = await createFounderTodo(user, parsed.data);
    return NextResponse.json({ todo }, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}
