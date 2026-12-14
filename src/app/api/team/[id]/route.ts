import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { deleteMember, toggleNewLeads, updateMemberRole } from "@/lib/leads";
import { bad, fail } from "@/lib/route";

export const dynamic = "force-dynamic";

const roleSchema = z.object({
  role: z.enum(["ADMIN", "MEMBER"]),
  duty: z.enum(["ALL", "OUTREACH", "DELIVERY"]),
});

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireAdmin();
    const id = (await ctx.params).id;
    const body = await req.json().catch(() => null);
    if (body && typeof body === "object" && "role" in body) {
      const parsed = roleSchema.safeParse(body);
      if (!parsed.success) return bad("Choose admin, marketing manager, or developer");
      const result = await updateMemberRole(admin, id, parsed.data);
      return NextResponse.json({ ok: true, ...result });
    }
    const result = await toggleNewLeads(id);
    return NextResponse.json({ ok: true, ...result });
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
