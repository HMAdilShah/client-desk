import { NextResponse } from "next/server";
import { z } from "zod";
import { requireTeam } from "@/lib/auth";
import { listProjects, setProjectStatus } from "@/lib/projects";
import { bad, fail } from "@/lib/route";

export const dynamic = "force-dynamic";

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireTeam();
    const parsed = z.object({ status: z.enum(["ACTIVE", "PAUSED", "DONE"]) }).safeParse(await req.json().catch(() => null));
    if (!parsed.success) return bad("Choose active, paused, or done");
    await setProjectStatus(user, (await ctx.params).id, parsed.data.status);
    return NextResponse.json({ projects: await listProjects(user) });
  } catch (error) {
    return fail(error);
  }
}
