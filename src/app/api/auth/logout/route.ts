import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/auth";
import { fail } from "@/lib/route";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    await clearSessionCookie();
    return NextResponse.json({ ok: true });
  } catch (error) {
    return fail(error);
  }
}
