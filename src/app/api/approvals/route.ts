import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { decideWorkOrder, listWorkOrders } from "@/lib/work";
import { bad, fail } from "@/lib/route";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireAdmin();
    return NextResponse.json({ orders: await listWorkOrders(user) });
  } catch (error) {
    return fail(error);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireAdmin();
    const parsed = z
      .object({ id: z.string().min(1), status: z.enum(["APPROVED", "DECLINED"]) })
      .safeParse(await req.json().catch(() => null));
    if (!parsed.success) return bad("Choose approve or decline");
    return NextResponse.json({ orders: await decideWorkOrder(user, parsed.data.id, parsed.data.status) });
  } catch (error) {
    return fail(error);
  }
}
