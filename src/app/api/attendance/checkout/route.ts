import { NextResponse } from "next/server";
import { checkOut } from "@/lib/attendance";
import { requireUser } from "@/lib/auth";
import { fail } from "@/lib/route";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const user = await requireUser();
    return NextResponse.json(await checkOut(user));
  } catch (error) {
    return fail(error);
  }
}
