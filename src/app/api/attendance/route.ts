import { NextResponse } from "next/server";
import { attendanceBoard, checkIn } from "@/lib/attendance";
import { requireUser } from "@/lib/auth";
import { fail } from "@/lib/route";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireUser();
    return NextResponse.json(await attendanceBoard(user));
  } catch (error) {
    return fail(error);
  }
}

export async function POST() {
  try {
    const user = await requireUser();
    return NextResponse.json(await checkIn(user));
  } catch (error) {
    return fail(error);
  }
}
