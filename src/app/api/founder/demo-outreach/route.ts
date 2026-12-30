import { NextResponse } from "next/server";
import { z } from "zod";
import { assertIngest, requireAdmin, requireAdminOrIngest } from "@/lib/auth";
import { createDemoOutreach, ingestDemoOutreach, listDemoOutreach, parseIngestOutreachBody, seedTodayDemoOutreach } from "@/lib/demo-outreach";
import { ensureFounderSchema } from "@/lib/founder-schema";
import { bad, fail } from "@/lib/route";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  businessName: z.string().trim().min(1, "Write the business name").max(200),
  businessArea: z.string().trim().max(200).optional(),
  category: z.string().trim().max(80).optional(),
  demoUrl: z.string().trim().max(2000).optional(),
  contactPhone: z.string().trim().max(80).optional(),
  contactEmail: z.string().trim().max(200).optional(),
  outreachMessage: z.string().trim().max(4000).optional(),
});

export async function GET(req: Request) {
  try {
    await ensureFounderSchema();
    const user = await requireAdminOrIngest(req.headers.get("authorization"));
    await seedTodayDemoOutreach(user.id);
    return NextResponse.json({ items: await listDemoOutreach(user.id) });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(req: Request) {
  try {
    await ensureFounderSchema();
    const authorization = req.headers.get("authorization");
    const body = await req.json().catch(() => null);
    if (authorization) {
      assertIngest(authorization);
      const items = parseIngestOutreachBody(body);
      return NextResponse.json(await ingestDemoOutreach(items));
    }
    const user = await requireAdmin();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) return bad(parsed.error.issues[0]?.message || "Invalid demo outreach");
    const item = await createDemoOutreach(user, parsed.data);
    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}
