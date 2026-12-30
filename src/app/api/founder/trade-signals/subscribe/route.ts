import { NextResponse } from "next/server";
import { ensureFounderSchema } from "@/lib/founder-schema";
import { anyTradeSignalsEnabled } from "@/lib/founder-prefs";
import { fail } from "@/lib/route";

export const dynamic = "force-dynamic";

const DESK_ORIGIN = "https://hmadilshah.github.io";

function deskCors(req: Request): HeadersInit {
  const origin = req.headers.get("origin") || "";
  if (origin !== DESK_ORIGIN) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    Vary: "Origin",
  };
}

export async function OPTIONS(req: Request) {
  return new NextResponse(null, { status: 204, headers: deskCors(req) });
}

export async function GET(req: Request) {
  try {
    await ensureFounderSchema();
    const tradeSignalsOn = await anyTradeSignalsEnabled();
    const response = NextResponse.json({ tradeSignalsOn });
    for (const [key, value] of Object.entries(deskCors(req))) response.headers.set(key, value);
    return response;
  } catch (error) {
    return fail(error);
  }
}
