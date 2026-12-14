import { NextResponse } from "next/server";
import { requireTeam } from "@/lib/auth";
import { monthlyReport } from "@/lib/report";
import { fail } from "@/lib/route";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const user = await requireTeam();
    const month = new URL(req.url).searchParams.get("month") || undefined;
    return NextResponse.json(await monthlyReport(user, month));
  } catch (error) {
    return fail(error);
  }
}
