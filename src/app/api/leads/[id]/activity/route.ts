import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { addActivity } from "@/lib/leads";
import { bad, fail } from "@/lib/route";
import { activitySchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const parsed = activitySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return bad(parsed.error.issues[0]?.message || "Invalid update");
    const lead = await addActivity(user, (await ctx.params).id, parsed.data);
    return NextResponse.json({ lead });
  } catch (error) {
    return fail(error);
  }
}
