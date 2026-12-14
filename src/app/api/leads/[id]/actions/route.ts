import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { quickAction } from "@/lib/leads";
import { bad, fail } from "@/lib/route";
import { actionSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const parsed = actionSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return bad(parsed.error.issues[0]?.message || "Invalid action");
    const lead = await quickAction(user, (await ctx.params).id, parsed.data.action, parsed.data.note);
    return NextResponse.json({ lead });
  } catch (error) {
    return fail(error);
  }
}
