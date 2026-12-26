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
    title: "Contact top WhatsApp and email leads",
    detail: "Prioritize direct WhatsApp, email, and phone leads, then warm follow-ups and proposals.",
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

export async function ensureDailyTemplates(ownerId: string) {
  const count = await prisma.dailyTaskTemplate.count({ where: { ownerId } });
  if (count > 0) return;
  await prisma.dailyTaskTemplate.createMany({
    data: DEFAULT_DAILY_TEMPLATES.map((item, index) => ({
      ownerId,
      key: item.key,
      title: item.title,
      detail: item.detail,
      category: item.category,
      priority: item.priority,
      active: true,
      sortOrder: index,
    })),
  });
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
  title?: string;
  detail?: string;
  category?: string;
  priority?: string;
  active?: boolean;
};

export async function createDailyTemplate(actor: SessionUser, input: TemplateWrite): Promise<DailyTaskTemplateJSON> {
  await ensureDailyTemplates(actor.id);
  const title = (input.title || "").trim();
  if (!title) throw new HttpError(400, "Write the repeating task");
  if (title.length > 240) throw new HttpError(400, "Keep the title under 240 characters");
  const detail = (input.detail || "").trim();
  if (detail.length > 4000) throw new HttpError(400, "Keep the detail under 4000 characters");
  let key = slugKey(title);
  const taken = await prisma.dailyTaskTemplate.findFirst({ where: { ownerId: actor.id, key }, select: { id: true } });
  if (taken) key = `${key}-${Date.now().toString(36)}`;
  const last = await prisma.dailyTaskTemplate.findFirst({
    where: { ownerId: actor.id },
    orderBy: { sortOrder: "desc" },
    select: { sortOrder: true },
  });
  const row = await prisma.dailyTaskTemplate.create({
    data: {
      ownerId: actor.id,
      key,
      title,
      detail,
      category: parseCategory(input.category),
      priority: parsePriority(input.priority),
      active: input.active !== false,
      sortOrder: (last?.sortOrder ?? -1) + 1,
    },
  });
  await generateTodayRepeatingTasks(actor.id);
  return toTemplateJSON(row);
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
