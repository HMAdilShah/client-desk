import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { founderDashboard } from "@/lib/founder";
import { fail } from "@/lib/route";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireAdmin();
    return NextResponse.json(await founderDashboard(user));
  } catch (error) {
    return fail(error);
  }
}
