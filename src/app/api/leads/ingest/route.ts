import { NextResponse } from "next/server";
import { assertIngest } from "@/lib/auth";
import { ingestLeads } from "@/lib/leads";
import { bad, fail } from "@/lib/route";
import { parseIngestBody } from "@/lib/validators";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    assertIngest(req.headers.get("authorization"));
    const parsed = parseIngestBody(await req.json().catch(() => null));
    if ("error" in parsed) return bad(parsed.error);
    const result = await ingestLeads(parsed.leads);
    return NextResponse.json(result);
  } catch (error) {
    return fail(error);
  }
}
