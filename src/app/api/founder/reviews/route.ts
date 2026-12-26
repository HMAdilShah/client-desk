import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { isISODate } from "@/lib/dates";
import { markReportReviewed } from "@/lib/founder";
import { bad, fail } from "@/lib/route";

export const dynamic = "force-dynamic";

const schema = z.object({
  subjectId: z.string().trim().min(1),
  workDate: z.string().trim().refine((value) => isISODate(value), "Use a YYYY-MM-DD date"),
  note: z.string().trim().max(1000).optional(),
});

export async function POST(req: Request) {
  try {
    const user = await requireAdmin();
    const parsed = schema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return bad(parsed.error.issues[0]?.message || "Invalid review");
    return NextResponse.json(await markReportReviewed(user, parsed.data));
  } catch (error) {
    return fail(error);
  }
}
