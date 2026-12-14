import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { dashboardData } from "@/lib/leads";
import { fail } from "@/lib/route";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireUser();
    return NextResponse.json(await dashboardData());
  } catch (error) {
    return fail(error);
  }
}
