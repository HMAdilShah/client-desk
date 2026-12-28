import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminOrIngest } from "@/lib/auth";
import { isISODate } from "@/lib/dates";
import { generateTodayRepeatingTasks } from "@/lib/daily-tasks";
import { createFounderTodo, ingestFounderTodos, listFounderTodos, parseIngestTodoBody } from "@/lib/founder";
import { ensureFounderSchema } from "@/lib/founder-schema";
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
  dueTime: z.string().trim().max(5).nullable().optional(),
  linkedUserId: z.string().trim().min(1).nullable().optional(),
  routineKey: z.string().trim().max(80).nullable().optional(),
  routineDate: z
    .string()
    .trim()
    .refine((value) => isISODate(value), "Use a YYYY-MM-DD date")
    .nullable()
    .optional(),
});

export async function GET(req: Request) {
  try {
    const authorization = req.headers.get("authorization");
    const user = await requireAdminOrIngest(authorization);
    if (authorization) {
      await ensureFounderSchema();
      await generateTodayRepeatingTasks(user.id);
    }
    return NextResponse.json({ todos: await listFounderTodos(user) });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(req: Request) {
  try {
    const authorization = req.headers.get("authorization");
    const user = await requireAdminOrIngest(authorization);
    const body = await req.json().catch(() => null);
    if (authorization) {
      const items = parseIngestTodoBody(body);
      const outcome = await ingestFounderTodos(user, items);
      if (!Array.isArray(body) && items.length === 1 && !(body && typeof body === "object" && ("tasks" in body || "items" in body))) {
        const first = outcome.results[0];
        return NextResponse.json(
          { todo: first.todo, result: first.result, created: outcome.created, skipped: outcome.skipped },
          { status: first.result === "created" ? 201 : 200 },
        );
      }
      return NextResponse.json(outcome, { status: outcome.created > 0 ? 201 : 200 });
    }
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) return bad(parsed.error.issues[0]?.message || "Invalid task");
    const todo = await createFounderTodo(user, parsed.data);
    return NextResponse.json({ todo }, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}
