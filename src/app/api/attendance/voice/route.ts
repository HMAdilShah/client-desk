import { NextResponse } from "next/server";
import { z } from "zod";
import { saveVoice } from "@/lib/attendance";
import { requireUser } from "@/lib/auth";
import { bad, fail } from "@/lib/route";

export const dynamic = "force-dynamic";

const schema = z.object({
  audioBase64: z.string().min(1),
  mimeType: z.string().min(1).max(80),
});

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const parsed = schema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return bad("Send the voice note from the recorder");
    return NextResponse.json(await saveVoice(user, parsed.data.audioBase64, parsed.data.mimeType));
  } catch (error) {
    return fail(error);
  }
}
