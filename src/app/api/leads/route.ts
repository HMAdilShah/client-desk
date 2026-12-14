import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { createLead, listLeads } from "@/lib/leads";
import { bad, fail } from "@/lib/route";
import { createLeadSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireUser();
    return NextResponse.json({ leads: await listLeads(user) });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const parsed = createLeadSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return bad(parsed.error.issues[0]?.message || "Invalid lead");
    const lead = await createLead(user, parsed.data);
    return NextResponse.json({ lead }, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}
