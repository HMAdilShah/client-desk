import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { updateFounderWork } from "@/lib/founder-work";
import { ensureFounderSchema } from "@/lib/founder-schema";
import { bad, fail } from "@/lib/route";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
  status: z.enum(["APPROVED", "SKIPPED", "NEEDS_APPROVAL"]),
});

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await ensureFounderSchema();
    const user = await requireAdmin();
    const parsed = patchSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return bad(parsed.error.issues[0]?.message || "Invalid work approval");
    const item = await updateFounderWork(user, (await ctx.params).id, parsed.data.status);
    return NextResponse.json({ item });
  } catch (error) {
    return fail(error);
  }
}
