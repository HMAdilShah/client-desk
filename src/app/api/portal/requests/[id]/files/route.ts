import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { addFile } from "@/lib/projects";
import { bad, fail } from "@/lib/route";

export const dynamic = "force-dynamic";

const schema = z.object({
  name: z.string().min(1).max(180),
  mimeType: z.string().min(1).max(120),
  audioBase64: z.string().min(1),
});

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const parsed = schema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return bad("Attach an image, video, voice note, or PDF under 2.5 MB");
    await addFile(user, (await ctx.params).id, parsed.data);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return fail(error);
  }
}
