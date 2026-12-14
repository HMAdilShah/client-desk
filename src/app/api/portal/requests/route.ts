import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { addRequest, listProjects } from "@/lib/projects";
import { bad, fail } from "@/lib/route";

export const dynamic = "force-dynamic";

const schema = z.object({
  projectId: z.string().min(1),
  kind: z.enum(["ISSUE", "NEW_WORK"]),
  body: z.string().trim().min(1, "Write what you need").max(8000),
  links: z.array(z.object({ url: z.string().trim().min(1).max(2000), label: z.string().trim().max(120).optional() })).max(8).optional(),
});

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const parsed = schema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return bad(parsed.error.issues[0]?.message || "Invalid request");
    const id = await addRequest(user, parsed.data);
    return NextResponse.json({ id, projects: await listProjects(user) }, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}
