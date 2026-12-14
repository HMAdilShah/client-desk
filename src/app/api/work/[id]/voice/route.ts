import { requireUser } from "@/lib/auth";
import { workVoice } from "@/lib/work";
import { fail } from "@/lib/route";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const file = await workVoice(user, (await ctx.params).id);
    return new Response(new Uint8Array(file.data), {
      headers: { "Content-Type": file.mime, "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return fail(error);
  }
}
