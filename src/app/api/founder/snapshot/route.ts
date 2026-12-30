import { NextResponse } from "next/server";
import { requireAdminOrIngest } from "@/lib/auth";
import { generateTodayRepeatingTasks, listDailyTemplates } from "@/lib/daily-tasks";
import { listDemoOutreach, seedTodayDemoOutreach } from "@/lib/demo-outreach";
import { listFounderTodos } from "@/lib/founder";
import { ensureFounderSchema } from "@/lib/founder-schema";
import { listFounderWork, seedFounderWork } from "@/lib/founder-work";
import { getTodayLinkedInPost } from "@/lib/linkedin-post";
import { fail } from "@/lib/route";
import { karachiDate } from "@/lib/dates";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    await ensureFounderSchema();
    const user = await requireAdminOrIngest(req.headers.get("authorization"));
    await generateTodayRepeatingTasks(user.id);
    await seedTodayDemoOutreach(user.id);
    await seedFounderWork(user.id);
    const [todos, outreach, work, templates, linkedin] = await Promise.all([
      listFounderTodos(user),
      listDemoOutreach(user.id),
      listFounderWork(user.id),
      listDailyTemplates(user),
      getTodayLinkedInPost(),
    ]);
    return NextResponse.json({
      today: karachiDate(),
      todos,
      outreach,
      work,
      templates,
      linkedin,
    });
  } catch (error) {
    return fail(error);
  }
}
