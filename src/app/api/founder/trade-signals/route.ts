import { NextResponse } from "next/server";
import { assertIngest, requireAdmin } from "@/lib/auth";
import { ensureFounderSchema } from "@/lib/founder-schema";
import { fail } from "@/lib/route";
import { listTradeSignals, parseTradeSignalBody, patchTradeSignal, upsertTradeSignals } from "@/lib/trade-signals";

export const dynamic = "force-dynamic";

const DESK_ORIGIN = "https://hmadilshah.github.io";

function deskCors(req: Request): HeadersInit {
  const origin = req.headers.get("origin") || "";
  if (origin !== DESK_ORIGIN) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type",
    Vary: "Origin",
  };
}

function withDeskCors(req: Request, response: NextResponse) {
  const headers = deskCors(req);
  for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
  return response;
}

function fromLiquidityDesk(req: Request) {
  return (req.headers.get("origin") || "") === DESK_ORIGIN;
}

async function allowIngestOrAdmin(req: Request) {
  const authorization = req.headers.get("authorization");
  if (authorization) assertIngest(authorization);
  else await requireAdmin();
}

export async function OPTIONS(req: Request) {
  return new NextResponse(null, { status: 204, headers: deskCors(req) });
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
    // The installed LiquidityPro desks post Ready tickets from GitHub Pages.
    // Browser Origin cannot be set by page script. Other callers still need
    // the ingest token or an admin session.
    if (!fromLiquidityDesk(req)) await allowIngestOrAdmin(req);
    const body = await req.json().catch(() => null);
    const signals = await upsertTradeSignals(parseTradeSignalBody(body));
    return withDeskCors(req, NextResponse.json({ signals }));
  } catch (error) {
    return withDeskCors(req, fail(error));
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
