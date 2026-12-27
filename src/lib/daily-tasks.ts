import type { TodoCategory, TodoPriority } from "@prisma/client";
import { HttpError, type SessionUser } from "./auth";
import { dateOnlyToDate, karachiDate } from "./dates";
import { prisma } from "./db";
import { TODO_CATEGORY_LABEL, TODO_PRIORITY_LABEL, parseCategory, parsePriority } from "./founder-meta";
import type { DailyTaskTemplateJSON, TodoCategoryKey, TodoPriorityKey } from "./types";

export const DEFAULT_DAILY_TEMPLATES: {
  key: string;
  title: string;
  detail: string;
  category: TodoCategoryKey;
  priority: TodoPriorityKey;
}[] = [
  {
    key: "trading-morning",
    title: "Review Exness setups and morning brief",
    detail: "Check liquidity-sweep / OB swing signals, v4 trial setups, and long-term buy zones.",
    category: "TRADING",
    priority: "HIGH",
  },
  {
    key: "outreach-leads",
    title: "Review Marketing Manager outreach stats",
    detail: "Check how many email and WhatsApp/phone leads are done versus remaining. Outreach execution stays with the Marketing Manager.",
    category: "OUTREACH",
    priority: "HIGH",
  },
  {
    key: "outreach-uae",
    title: "Send UAE demo-site WhatsApp outreach",
    detail: "Open Demo Website Outreach, copy each message, reach the business, then mark it done.",
    category: "OUTREACH",
    priority: "HIGH",
  },
  {
    key: "azam-report",
    title: "Review Azam's previous working day and today report",
    detail: "Read Azam's previous working day report and today's report, then log any action or next task.",
    category: "TEAM",
    priority: "HIGH",
  },
  {
    key: "team-performance",
    title: "Review team performance and actions",
    detail: "Check Iqra's outreach numbers, then Adnan, Hassan, and the rest of the developers' work reports.",
    category: "TEAM",
    priority: "HIGH",
  },
  {
    key: "linkedin-post",
    title: "Daily LinkedIn Post",
    detail: "Publish one LinkedIn post from your Flutter portfolio or a current mobile/AI trend, then mark this done.",
    category: "AGENCY",
    priority: "HIGH",
  },
  {
    key: "inbound-agency-partners",
    title: "Pitch 2 UK/Gulf marketing agencies (white-label / 15% referral)",
    detail: "Message 2 non-technical social media, branding, or SEO agencies in regional UK, UAE, Saudi Arabia, or Qatar offering white-label Flutter/web builds or a 15% referral fee.",
    category: "OUTREACH",
    priority: "HIGH",
  },
  {
    key: "inbound-app-teardown",
    title: "Send 1 App Store / Play Store 1-star rescue video",
    detail: "Pick 1 local Saudi, Qatar, UAE, or UK restaurant/clinic/salon app rated 2.0-3.5 stars, record a 60s screen teardown showing 2 fixes, and send to the founder on WhatsApp or LinkedIn.",
    category: "OUTREACH",
    priority: "HIGH",
  },
  {
    key: "inbound-short-reel",
    title: "Post 1 short Flutter demo Reel / TikTok / Short (30s)",
    detail: "Share a 30s screen clip of a real POS, kitchen, delivery, or salon demo solving an owner pain point with WhatsApp CTA (+92 320 4878519).",
    category: "AGENCY",
    priority: "MEDIUM",
  },
  {
    key: "inbound-hardware-suppliers",
    title: "Contact 2 POS / salon / clinic equipment suppliers for referrals",
    detail: "Reach out to thermal printer, POS hardware, clinic, or salon suppliers in Pakistan, UAE, Saudi, or UK offering a flat per-client referral commission.",
    category: "OUTREACH",
    priority: "MEDIUM",
  },
  {
    key: "inbound-seo-calculator",
    title: "Build or optimize 1 niche SEO calculator on zephyrsols.co.uk",
    detail: "Ship or improve a problem-specific free tool (e.g. Talabat/Just Eat commission calculator, Saudi ZATCA QR generator, clinic no-show calculator) targeting the 5 focus markets.",
    category: "AGENCY",
    priority: "MEDIUM",
  },
  {
    key: "inbound-flutter-oss",
    title: "Spend 20 min on open-source Flutter starter kit (pub.dev / GitHub)",
    detail: "Advance a practical Gulf/UK Flutter package (Saudi ZATCA QR widget, RTL POS thermal printer starter, or WhatsApp booking kit) to pull inbound founder/CTO leads.",
    category: "AGENCY",
    priority: "LOW",
  },
];

function slugKey(title: string) {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  return slug || `task-${Date.now()}`;
}

function toTemplateJSON(row: {
  id: string;
  key: string;
  title: string;
  detail: string;
  category: TodoCategory;
  priority: TodoPriority;
  active: boolean;
  sortOrder: number;
}): DailyTaskTemplateJSON {
  return {
    id: row.id,
    key: row.key,
    title: row.title,
    detail: row.detail,
    category: row.category,
    categoryLabel: TODO_CATEGORY_LABEL[row.category],
    priority: row.priority,
    priorityLabel: TODO_PRIORITY_LABEL[row.priority],
    active: row.active,
    sortOrder: row.sortOrder,
  };
}

const LEGACY_OUTREACH_LEADS_TITLE = "Contact top WhatsApp and email leads";

async function reframeOutreachLeadsTemplate(ownerId: string) {
  const next = DEFAULT_DAILY_TEMPLATES.find((item) => item.key === "outreach-leads");
  if (!next) return;
  const current = await prisma.dailyTaskTemplate.findFirst({
    where: { ownerId, key: "outreach-leads" },
  });
  if (!current) return;
  if (current.title !== LEGACY_OUTREACH_LEADS_TITLE && current.title !== next.title) return;
  if (current.title === next.title && current.detail === next.detail) return;
  await prisma.dailyTaskTemplate.update({
    where: { id: current.id },
    data: { title: next.title, detail: next.detail, category: next.category, priority: next.priority },
  });
  const today = dateOnlyToDate(karachiDate());
  await prisma.founderTodo.updateMany({
    where: {
      ownerId,
      routineKey: "outreach-leads",
      routineDate: today,
      status: { not: "DONE" },
      title: LEGACY_OUTREACH_LEADS_TITLE,
    },
    data: { title: next.title, detail: next.detail, category: next.category, priority: next.priority },
  });
}

export async function ensureDailyTemplates(ownerId: string) {
  const existing = await prisma.dailyTaskTemplate.findMany({
    where: { ownerId },
    select: { key: true, title: true, sortOrder: true },
  });
  const keys = new Set(existing.map((row) => row.key));
  const titles = new Set(existing.map((row) => row.title));
  const missing = DEFAULT_DAILY_TEMPLATES.filter((item) => !keys.has(item.key) && !titles.has(item.title));
  if (missing.length > 0) {
    let sortOrder = existing.reduce((max, row) => Math.max(max, row.sortOrder), -1);
    await prisma.dailyTaskTemplate.createMany({
      data: missing.map((item) => {
        sortOrder += 1;
        return {
          ownerId,
          key: item.key,
          title: item.title,
          detail: item.detail,
          category: item.category,
          priority: item.priority,
          active: true,
          sortOrder,
        };
      }),
      skipDuplicates: true,
    });
  }
  await reframeOutreachLeadsTemplate(ownerId);
}

export async function generateTodayRepeatingTasks(ownerId: string) {
  await ensureDailyTemplates(ownerId);
  const today = karachiDate();
  const dueDate = dateOnlyToDate(today);
  const templates = await prisma.dailyTaskTemplate.findMany({
    where: { ownerId, active: true },
    orderBy: { sortOrder: "asc" },
  });
  let added = 0;
  let skipped = 0;
  for (const item of templates) {
    const existing = await prisma.founderTodo.findFirst({
      where: { ownerId, routineKey: item.key, routineDate: dueDate },
      select: { id: true },
    });
    if (existing) {
      skipped += 1;
      continue;
    }
    await prisma.founderTodo.create({
      data: {
        ownerId,
        title: item.title,
        detail: item.detail,
        category: item.category,
        priority: item.priority,
        status: "PENDING",
        dueDate,
        routineKey: item.key,
        routineDate: dueDate,
      },
    });
    added += 1;
  }
  return { added, skipped };
}

export async function listDailyTemplates(actor: SessionUser): Promise<DailyTaskTemplateJSON[]> {
  await ensureDailyTemplates(actor.id);
  const rows = await prisma.dailyTaskTemplate.findMany({
    where: { ownerId: actor.id },
    orderBy: { sortOrder: "asc" },
  });
  return rows.map(toTemplateJSON);
}

export type TemplateWrite = {
  key?: string;
  title?: string;
  detail?: string;
  category?: string;
  priority?: string;
  active?: boolean;
};

export type IngestTemplateResult = {
  key: string;
  result: "created" | "updated";
  id: string;
  template: DailyTaskTemplateJSON;
};

function cleanTemplateWrite(input: TemplateWrite, requireTitle: boolean) {
  const title = (input.title || "").trim();
  if (requireTitle && !title) throw new HttpError(400, "Write the repeating task");
  if (title.length > 240) throw new HttpError(400, "Keep the title under 240 characters");
  const detail = input.detail === undefined ? undefined : input.detail.trim();
  if (detail && detail.length > 4000) throw new HttpError(400, "Keep the detail under 4000 characters");
  const key = (input.key || "").trim();
  if (key.length > 80) throw new HttpError(400, "Keep the repeating task key under 80 characters");
  return { title, detail, key };
}

export async function createDailyTemplate(actor: SessionUser, input: TemplateWrite): Promise<DailyTaskTemplateJSON> {
  await ensureDailyTemplates(actor.id);
  const cleaned = cleanTemplateWrite(input, true);
  let key = cleaned.key || slugKey(cleaned.title);
  const taken = await prisma.dailyTaskTemplate.findFirst({ where: { ownerId: actor.id, key }, select: { id: true } });
  if (taken) {
    if (cleaned.key) throw new HttpError(400, "That repeating task key is already on the list");
    key = `${key}-${Date.now().toString(36)}`;
  }
  const last = await prisma.dailyTaskTemplate.findFirst({
    where: { ownerId: actor.id },
    orderBy: { sortOrder: "desc" },
    select: { sortOrder: true },
  });
  const row = await prisma.dailyTaskTemplate.create({
    data: {
      ownerId: actor.id,
      key,
      title: cleaned.title,
      detail: cleaned.detail || "",
      category: parseCategory(input.category),
      priority: parsePriority(input.priority),
      active: input.active !== false,
      sortOrder: (last?.sortOrder ?? -1) + 1,
    },
  });
  await generateTodayRepeatingTasks(actor.id);
  return toTemplateJSON(row);
}

export function parseIngestTemplateBody(body: unknown): TemplateWrite[] {
  const list = Array.isArray(body)
    ? body
    : body && typeof body === "object" && Array.isArray((body as { templates?: unknown }).templates)
      ? (body as { templates: unknown[] }).templates
      : body && typeof body === "object" && Array.isArray((body as { items?: unknown }).items)
        ? (body as { items: unknown[] }).items
        : body && typeof body === "object" && ("title" in (body as object) || "key" in (body as object))
          ? [body]
          : null;
  if (!list) throw new HttpError(400, "Send a repeating task object or an array of them");
  if (list.length === 0) throw new HttpError(400, "Send at least one repeating task");
  if (list.length > 200) throw new HttpError(400, "Send at most 200 repeating tasks at a time");
  return list as TemplateWrite[];
}

export async function upsertDailyTemplate(actor: SessionUser, input: TemplateWrite): Promise<IngestTemplateResult> {
  await ensureDailyTemplates(actor.id);
  const cleaned = cleanTemplateWrite(input, false);
  const existing = cleaned.key
    ? await prisma.dailyTaskTemplate.findFirst({ where: { ownerId: actor.id, key: cleaned.key } })
    : cleaned.title
      ? await prisma.dailyTaskTemplate.findFirst({ where: { ownerId: actor.id, title: cleaned.title } })
      : null;
  if (existing) {
    const template = await updateDailyTemplate(actor, existing.id, {
      title: cleaned.title || undefined,
      detail: cleaned.detail,
      category: input.category,
      priority: input.priority,
      active: input.active,
    });
    return { key: template.key, result: "updated", id: template.id, template };
  }
  if (!cleaned.title) throw new HttpError(400, "Write the repeating task");
  const template = await createDailyTemplate(actor, { ...input, key: cleaned.key || undefined, title: cleaned.title });
  return { key: template.key, result: "created", id: template.id, template };
}

export async function ingestDailyTemplates(
  actor: SessionUser,
  items: TemplateWrite[],
): Promise<{ created: number; updated: number; results: IngestTemplateResult[] }> {
  const results: IngestTemplateResult[] = [];
  let created = 0;
  let updated = 0;
  for (const item of items) {
    const outcome = await upsertDailyTemplate(actor, item);
    if (outcome.result === "created") created += 1;
    else updated += 1;
    results.push(outcome);
  }
  return { created, updated, results };
}

export async function updateDailyTemplate(actor: SessionUser, id: string, input: TemplateWrite): Promise<DailyTaskTemplateJSON> {
  const current = await prisma.dailyTaskTemplate.findFirst({ where: { id, ownerId: actor.id } });
  if (!current) throw new HttpError(404, "That repeating task is gone");
  const data: {
    title?: string;
    detail?: string;
    category?: TodoCategory;
    priority?: TodoPriority;
    active?: boolean;
  } = {};
  if (input.title !== undefined) {
    const title = input.title.trim();
    if (!title) throw new HttpError(400, "Write the repeating task");
    if (title.length > 240) throw new HttpError(400, "Keep the title under 240 characters");
    data.title = title;
  }
  if (input.detail !== undefined) {
    const detail = input.detail.trim();
    if (detail.length > 4000) throw new HttpError(400, "Keep the detail under 4000 characters");
    data.detail = detail;
  }
  if (input.category !== undefined) data.category = parseCategory(input.category);
  if (input.priority !== undefined) data.priority = parsePriority(input.priority);
  if (input.active !== undefined) data.active = Boolean(input.active);
  const row = await prisma.dailyTaskTemplate.update({ where: { id }, data });
  if (row.active) await generateTodayRepeatingTasks(actor.id);
  return toTemplateJSON(row);
}

export async function deleteDailyTemplate(actor: SessionUser, id: string): Promise<void> {
  const current = await prisma.dailyTaskTemplate.findFirst({ where: { id, ownerId: actor.id }, select: { id: true } });
  if (!current) throw new HttpError(404, "That repeating task is gone");
  await prisma.dailyTaskTemplate.delete({ where: { id } });
}
