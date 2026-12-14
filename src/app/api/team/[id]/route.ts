import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { deleteMember, setNewLeadOwner } from "@/lib/leads";
import { fail } from "@/lib/route";

export const dynamic = "force-dynamic";

export async function PATCH(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin();
    await setNewLeadOwner((await ctx.params).id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireAdmin();
    await deleteMember(admin, (await ctx.params).id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return fail(error);
  }
}
