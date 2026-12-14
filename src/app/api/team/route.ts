import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { createMember, listPeople } from "@/lib/leads";
import { bad, fail } from "@/lib/route";
import { memberSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAdmin();
    return NextResponse.json({ users: await listPeople() });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(req: Request) {
  try {
    await requireAdmin();
    const parsed = memberSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return bad(parsed.error.issues[0]?.message || "Invalid teammate");
    const user = await createMember(parsed.data);
    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}
