import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { loadTodayRoutine } from "@/lib/founder";
import { fail } from "@/lib/route";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const user = await requireAdmin();
    return NextResponse.json(await loadTodayRoutine(user));
  } catch (error) {
    return fail(error);
  }
}
