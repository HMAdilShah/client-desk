import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminOrIngest } from "@/lib/auth";
import { createDailyTemplate, ingestDailyTemplates, listDailyTemplates, parseIngestTemplateBody } from "@/lib/daily-tasks";
import { ensureFounderSchema } from "@/lib/founder-schema";
import { bad, fail } from "@/lib/route";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  title: z.string().trim().min(1, "Write the repeating task").max(240),
  detail: z.string().trim().max(4000).optional(),
  category: z.string().trim().optional(),
  priority: z.string().trim().optional(),
  dueTime: z.string().trim().max(5).optional(),
  active: z.boolean().optional(),
  key: z.string().trim().max(80).optional(),
});

export async function GET(req: Request) {
  try {
    const user = await requireAdminOrIngest(req.headers.get("authorization"));
    await ensureFounderSchema();
    return NextResponse.json({ templates: await listDailyTemplates(user) });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(req: Request) {
  try {
    const authorization = req.headers.get("authorization");
    const user = await requireAdminOrIngest(authorization);
    await ensureFounderSchema();
    const body = await req.json().catch(() => null);
    if (authorization) {
      const items = parseIngestTemplateBody(body);
      const outcome = await ingestDailyTemplates(user, items);
      if (!Array.isArray(body) && items.length === 1 && !(body && typeof body === "object" && ("templates" in body || "items" in body))) {
        const first = outcome.results[0];
        return NextResponse.json(
          { template: first.template, result: first.result, created: outcome.created, updated: outcome.updated },
          { status: first.result === "created" ? 201 : 200 },
        );
      }
      return NextResponse.json(outcome, { status: outcome.created > 0 ? 201 : 200 });
    }
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) return bad(parsed.error.issues[0]?.message || "Invalid repeating task");
    const template = await createDailyTemplate(user, parsed.data);
    return NextResponse.json({ template }, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}
