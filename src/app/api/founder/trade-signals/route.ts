import { NextResponse } from "next/server";
import { assertIngest, requireAdmin } from "@/lib/auth";
import { ensureFounderSchema } from "@/lib/founder-schema";
import { fail } from "@/lib/route";
import { listTradeSignals, parseTradeSignalBody, patchTradeSignal, upsertTradeSignals } from "@/lib/trade-signals";

export const dynamic = "force-dynamic";

async function allowIngestOrAdmin(req: Request) {
  const authorization = req.headers.get("authorization");
  if (authorization) assertIngest(authorization);
  else await requireAdmin();
}

export async function GET(req: Request) {
  try {
    await ensureFounderSchema();
    await allowIngestOrAdmin(req);
    const status = new URL(req.url).searchParams.get("status");
    const signals = await listTradeSignals(status);
    return NextResponse.json({ signals });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(req: Request) {
  try {
    await ensureFounderSchema();
    await allowIngestOrAdmin(req);
    const body = await req.json().catch(() => null);
    const signals = await upsertTradeSignals(parseTradeSignalBody(body));
    return NextResponse.json({ signals });
  } catch (error) {
    return fail(error);
  }
}

export async function PATCH(req: Request) {
  try {
    await ensureFounderSchema();
    await requireAdmin();
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Send the trade signal as JSON" }, { status: 400 });
    }
    const signal = await patchTradeSignal(body as { id?: string; signalKey?: string; status?: string });
    return NextResponse.json({ signal });
  } catch (error) {
    return fail(error);
  }
}
