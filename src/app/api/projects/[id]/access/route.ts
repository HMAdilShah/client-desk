import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { grantProject, listProjects } from "@/lib/projects";
import { bad, fail } from "@/lib/route";

export const dynamic = "force-dynamic";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireAdmin();
    const parsed = z.object({ userId: z.string().min(1) }).safeParse(await req.json().catch(() => null));
    if (!parsed.success) return bad("Choose a client");
    await grantProject((await ctx.params).id, parsed.data.userId);
    return NextResponse.json({ projects: await listProjects(admin) });
  } catch (error) {
    return fail(error);
  }
}
