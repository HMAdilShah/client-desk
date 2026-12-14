import { NextResponse } from "next/server";
import { requireAdmin, requireUser } from "@/lib/auth";
import { deleteLead, getLead, updateLead } from "@/lib/leads";
import { bad, fail } from "@/lib/route";
import { patchLeadSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  try {
    const user = await requireUser();
    return NextResponse.json({ lead: await getLead((await ctx.params).id, user) });
  } catch (error) {
    return fail(error);
  }
}

export async function PATCH(req: Request, ctx: Ctx) {
  try {
    const user = await requireUser();
    const parsed = patchLeadSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return bad(parsed.error.issues[0]?.message || "Invalid lead");
    const lead = await updateLead(user, (await ctx.params).id, parsed.data);
    return NextResponse.json({ lead });
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(_req: Request, ctx: Ctx) {
  try {
    await requireAdmin();
    await deleteLead((await ctx.params).id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return fail(error);
  }
}
