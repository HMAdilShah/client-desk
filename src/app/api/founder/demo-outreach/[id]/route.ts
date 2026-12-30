import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin, requireAdminOrIngest } from "@/lib/auth";
import { deleteDemoOutreach, updateDemoOutreach } from "@/lib/demo-outreach";
import { ensureFounderSchema } from "@/lib/founder-schema";
import { bad, fail } from "@/lib/route";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
  businessName: z.string().trim().min(1).max(200).optional(),
  businessArea: z.string().trim().max(200).optional(),
  category: z.string().trim().max(80).optional(),
  demoUrl: z.string().trim().max(2000).optional(),
  contactPhone: z.string().trim().max(80).optional(),
  contactEmail: z.string().trim().max(200).optional(),
  outreachMessage: z.string().trim().max(4000).optional(),
  followUpMessage: z.string().trim().max(4000).optional(),
  status: z.string().trim().optional(),
  followUpAction: z.enum(["sent", "close"]).optional(),
  contactStatus: z.enum(["FOUND", "NOT_FOUND"]).optional(),
  demoApproval: z.enum(["NONE", "NEEDS_APPROVAL", "APPROVED", "SKIPPED"]).optional(),
});

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await ensureFounderSchema();
    const authorization = req.headers.get("authorization");
    const user = authorization ? await requireAdminOrIngest(authorization) : await requireAdmin();
    const parsed = patchSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return bad(parsed.error.issues[0]?.message || "Invalid demo outreach");
    if (authorization) {
      if (parsed.data.demoApproval === "APPROVED" || parsed.data.demoApproval === "SKIPPED") {
        return bad("Adil approves or skips a demo on the dashboard. Do not mark it from ingest.");
      }
      if (parsed.data.demoUrl) {
        return bad("Approve the demo first. No demo URL is added from ingest.");
      }
    }
    const item = await updateDemoOutreach(user, (await ctx.params).id, parsed.data);
    return NextResponse.json({ item });
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await ensureFounderSchema();
    const user = await requireAdmin();
    await deleteDemoOutreach(user, (await ctx.params).id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return fail(error);
  }
}
