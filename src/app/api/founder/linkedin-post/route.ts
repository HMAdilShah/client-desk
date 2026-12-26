import { NextResponse } from "next/server";
import { assertIngest, requireAdmin } from "@/lib/auth";
import { ensureFounderSchema } from "@/lib/founder-schema";
import { patchLinkedInPost, upsertLinkedInPost, type LinkedInPostWrite } from "@/lib/linkedin-post";
import { fail } from "@/lib/route";

export const dynamic = "force-dynamic";

async function readBody(req: Request): Promise<LinkedInPostWrite> {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new Error("invalid");
  }
  return body as LinkedInPostWrite;
}

export async function POST(req: Request) {
  try {
    await ensureFounderSchema();
    const authorization = req.headers.get("authorization");
    if (authorization) assertIngest(authorization);
    else await requireAdmin();
    let input: LinkedInPostWrite;
    try {
      input = await readBody(req);
    } catch {
      return NextResponse.json({ error: "Send the LinkedIn post as JSON" }, { status: 400 });
    }
    const post = await upsertLinkedInPost(input);
    return NextResponse.json({ post });
  } catch (error) {
    return fail(error);
  }
}

export async function PATCH(req: Request) {
  try {
    await ensureFounderSchema();
    await requireAdmin();
    let input: LinkedInPostWrite;
    try {
      input = await readBody(req);
    } catch {
      return NextResponse.json({ error: "Send the LinkedIn post as JSON" }, { status: 400 });
    }
    const post = await patchLinkedInPost(input);
    return NextResponse.json({ post });
  } catch (error) {
    return fail(error);
  }
}
