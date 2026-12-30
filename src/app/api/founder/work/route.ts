import { NextResponse } from "next/server";
import { requireAdminOrIngest } from "@/lib/auth";
import { ingestFounderWork, listFounderWork, parseIngestWorkBody, seedFounderWork } from "@/lib/founder-work";
import { ensureFounderSchema } from "@/lib/founder-schema";
import { fail } from "@/lib/route";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    await ensureFounderSchema();
    const user = await requireAdminOrIngest(req.headers.get("authorization"));
    await seedFounderWork(user.id);
    return NextResponse.json({ items: await listFounderWork(user.id) });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(req: Request) {
  try {
    await ensureFounderSchema();
    const user = await requireAdminOrIngest(req.headers.get("authorization"));
    await seedFounderWork(user.id);
    const items = parseIngestWorkBody(await req.json().catch(() => null));
    return NextResponse.json({ items: await ingestFounderWork(user.id, items) });
  } catch (error) {
    return fail(error);
  }
}
