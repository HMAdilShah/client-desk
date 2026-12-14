import { NextResponse } from "next/server";
import { z } from "zod";
import { HttpError, requireTeam, requireUser } from "@/lib/auth";
import { createProject, listProjects } from "@/lib/projects";
import { bad, fail } from "@/lib/route";

export const dynamic = "force-dynamic";

const schema = z.object({
  name: z.string().trim().min(1, "Name the project").max(160),
  clientLabel: z.string().trim().max(160).optional(),
  summary: z.string().trim().max(4000).optional(),
});

export async function GET() {
  try {
    const user = await requireUser();
    if (user.duty === "OUTREACH") throw new HttpError(403, "Projects are for developers");
    return NextResponse.json({ projects: await listProjects(user) });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(req: Request) {
  try {
    await requireTeam();
    const parsed = schema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return bad(parsed.error.issues[0]?.message || "Invalid project");
    const id = await createProject(parsed.data);
    return NextResponse.json({ id }, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}
