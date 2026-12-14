import { NextResponse } from "next/server";
import { z } from "zod";
import { requireTeam } from "@/lib/auth";
import { listWorkReports, saveWorkReport } from "@/lib/work";
import { bad, fail } from "@/lib/route";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireTeam();
    return NextResponse.json({ reports: await listWorkReports(user) });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireTeam();
    const parsed = z
      .object({
        body: z.string().trim().max(4000).optional(),
        projectId: z.string().trim().min(1).nullable().optional(),
        workDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        audioBase64: z.string().min(1).optional(),
        mimeType: z.string().min(1).max(80).optional(),
      })
      .safeParse(await req.json().catch(() => null));
    if (!parsed.success) return bad("Write the day's work");
    return NextResponse.json({ reports: await saveWorkReport(user, parsed.data) });
  } catch (error) {
    return fail(error);
  }
}
