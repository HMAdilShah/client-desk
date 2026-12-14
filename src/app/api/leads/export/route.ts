import { NextResponse } from "next/server";
import { assertIngest } from "@/lib/auth";
import { exportLeads } from "@/lib/leads";
import { fail } from "@/lib/route";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    assertIngest(req.headers.get("authorization"));
    const data = await exportLeads();
    return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return fail(error);
  }
}
