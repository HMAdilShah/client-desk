import { NextResponse } from "next/server";
import { requireTeam } from "@/lib/auth";
import { listPeople } from "@/lib/leads";
import { fail } from "@/lib/route";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireTeam();
    const users = await listPeople();
    return NextResponse.json({
      users: users.map((user) => ({ id: user.id, name: user.name, role: user.role, email: user.email })),
    });
  } catch (error) {
    return fail(error);
  }
}
