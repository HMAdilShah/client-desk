import type { TodoCategory, TodoPriority } from "@prisma/client";
import { HttpError, type SessionUser } from "./auth";
import { dateOnlyToDate, karachiDate } from "./dates";
import { prisma } from "./db";
import { TODO_CATEGORY_LABEL, TODO_PRIORITY_LABEL, parseCategory, parsePriority } from "./founder-meta";
import { isDueTime } from "./outreach-time";
import type { DailyTaskTemplateJSON, TodoCategoryKey, TodoPriorityKey } from "./types";

export const DEFAULT_DAILY_TEMPLATES: {
  key: string;
  title: string;
  detail: string;
  category: TodoCategoryKey;
  priority: TodoPriorityKey;
  dueTime: string;
}[] = [
  {
    key: "trading-morning",
    title: "Review Exness setups and morning brief",
    detail: "Open the four LiquidityPro desks and review Ready, Behind ready, SMC, Stop entry, and Position tickets. Desk 1 https://hmadilshah.github.io/liquidity-pro-webapp/focus/ Desk 2 https://hmadilshah.github.io/liquidity-pro-webapp/focus2/ Desk 3 https://hmadilshah.github.io/liquidity-pro-webapp/wide1/ Desk 4 https://hmadilshah.github.io/liquidity-pro-webapp/wide2/. Ready tickets also land in Trade Signals on this dashboard. Place any order yourself on Exness https://my.exness.com/. Public desk prices are not Exness fills. Sat–Sun PKT the desks watch BTCUSD and ETHUSD only.",
    category: "TRADING",
    priority: "HIGH",
    dueTime: "09:00",
  },
  {
    key: "trading-ready",
    title: "Check Ready tickets on the four desks",
    detail: "Open each desk and check Ready: Desk 1 https://hmadilshah.github.io/liquidity-pro-webapp/focus/ Desk 2 https://hmadilshah.github.io/liquidity-pro-webapp/focus2/ Desk 3 https://hmadilshah.github.io/liquidity-pro-webapp/wide1/ Desk 4 https://hmadilshah.github.io/liquidity-pro-webapp/wide2/. Ready tickets also appear in Trade Signals on this dashboard. If you take a ticket, place it yourself on Exness https://my.exness.com/.",
    category: "TRADING",
    priority: "HIGH",
    dueTime: "13:00",
  },
  {
    key: "trading-trail",
    title: "Update placed trades that need a trail",
    detail: "On each desk, open Placed and trailing: Desk 1 https://hmadilshah.github.io/liquidity-pro-webapp/focus/ Desk 2 https://hmadilshah.github.io/liquidity-pro-webapp/focus2/ Desk 3 https://hmadilshah.github.io/liquidity-pro-webapp/wide1/ Desk 4 https://hmadilshah.github.io/liquidity-pro-webapp/wide2/. If a trade needs the stop moved, update it yourself on Exness https://my.exness.com/.",
    category: "TRADING",
    priority: "HIGH",
    dueTime: "16:00",
  },
  {
    key: "outreach-leads",
    title: "Reach 10 new people today",
    detail: "Your daily target is 10 new outreach messages. Copy each ready message, send it yourself, then mark that person reached. Follow-ups are extra and do not count toward the 10.",
    category: "OUTREACH",
    priority: "HIGH",
    dueTime: "10:30",
  },
  {
    key: "outreach-followups",
    title: "Send today's outreach follow-ups",
    detail: "Open Outreach, copy each follow-up that is due, send it, then mark Follow-up sent. These sit on top of the 10 new people.",
    category: "OUTREACH",
    priority: "HIGH",
    dueTime: "11:00",
  },
  {
    key: "outreach-uae",
    title: "Check replies and move warm leads forward",
    detail: "Read replies from people already contacted. If a contact is missing, mark Contact not found. If a demo would help, leave it on Needs your approval until you approve it.",
    category: "OUTREACH",
    priority: "HIGH",
    dueTime: "16:00",
  },
  {
    key: "azam-report",
    title: "Review Azam's previous working day and today report",
    detail: "Read Azam's previous working day report and today's report, then log any action or next task.",
    category: "TEAM",
    priority: "HIGH",
    dueTime: "09:30",
  },
  {
    key: "team-performance",
    title: "Review team performance and actions",
    detail: "Check Iqra's outreach numbers, then Adnan, Hassan, and the rest of the developers' work reports.",
    category: "TEAM",
    priority: "HIGH",
    dueTime: "17:00",
  },
  {
    key: "linkedin-post",
    title: "Daily LinkedIn Post",
    detail: "Publish today's ready LinkedIn post in your own voice, as one developer sharing a problem, a fix, and a checklist. Generic app types only. Then mark this done.",
    category: "AGENCY",
    priority: "HIGH",
    dueTime: "12:30",
  },
  {
    key: "inbound-agency-partners",
    title: "Send today's ready agency messages",
    detail: "Open Outreach. Each agency card has a subject and a white-label message with no link. Copy both and send them yourself.",
    category: "OUTREACH",
    priority: "HIGH",
    dueTime: "14:30",
  },
  {
    key: "inbound-app-teardown",
    title: "Send the ready Dailymealz note",
    detail: "Open Approvals. Read the Dailymealz details first: Play Store 2.6 stars, public reviews mention changing today's meal and the app feeling hard to use, email info@dailymealz.com. Then approve or skip a demo. The note can be sent from Outreach. No demo or video until you approve it.",
    category: "OUTREACH",
    priority: "HIGH",
    dueTime: "11:00",
  },
  {
    key: "inbound-short-reel",
    title: "Post 1 short Flutter demo Reel / TikTok / Short (30s)",
    detail: "Share a 30s screen clip of a real POS, kitchen, delivery, or salon demo. Sign it as Adil from Zephyr Solutions, with WhatsApp +92 320 4878519.",
    category: "AGENCY",
    priority: "MEDIUM",
    dueTime: "18:00",
  },
  {
    key: "inbound-hardware-suppliers",
    title: "Contact 2 POS / salon / clinic equipment suppliers for referrals",
    detail: "Reach out to thermal printer, POS hardware, clinic, or salon suppliers in Pakistan, UAE, Saudi, or UK offering a flat per-client referral commission.",
    category: "OUTREACH",
    priority: "MEDIUM",
    dueTime: "15:00",
  },
  {
    key: "inbound-seo-calculator",
    title: "Review the clinic calculator and ZATCA helper",
    detail: "Open Approvals. Read the clinic no-show calculator and the Saudi ZATCA QR helper first. Copy the task prompt into ChatGPT, Claude, Gemini, Groq, or Codex if you want extra tokens used on the same job. Approve only if you want that public page built. Nothing is published before that yes.",
    category: "AGENCY",
    priority: "MEDIUM",
    dueTime: "19:00",
  },
  {
    key: "inbound-flutter-oss",
    title: "Review the WhatsApp booking Flutter kit",
    detail: "Open Approvals. Read the WhatsApp booking kit details first. Copy the task prompt into another AI platform if you want those tokens used on the same package. Approve only if you want it prepared for GitHub. Nothing is published before that yes.",
    category: "AGENCY",
    priority: "LOW",
    dueTime: "20:00",
  },
  {
    key: "ai-signup-flow",
    title: "AI platform signup flow",
    detail:
      "Use one real account per platform. Skip any platform already signed up. 1 ChatGPT https://chatgpt.com/registration 2 Claude https://claude.ai/login 3 Google AI Studio https://aistudio.google.com 4 Groq https://console.groq.com 5 OpenRouter https://openrouter.ai 6 Cloudflare Workers AI https://dash.cloudflare.com/sign-up 7 Perplexity https://www.perplexity.ai 8 GitHub Copilot only if this GitHub account can use it. Do not save API keys in a project file. Mark done when the missing signups for today are finished.",
    category: "AGENCY",
    priority: "HIGH",
    dueTime: "08:45",
  },
  {
    key: "daily-own-product",
    title: "Review today's own product idea",
    detail: "Open today's product card on this dashboard. It is a generic app type that competitors often sell on a high subscription. Decide if we should publish a free or very small-fee version.",
    category: "AGENCY",
    priority: "MEDIUM",
    dueTime: "17:30",
  },
  {
    key: "ai-use-tokens",
    title: "Spend today's free AI tokens on real work",
    detail:
      "Open FOUNDER-INGEST.md or copy today's Approvals prompt. Paste it into ChatGPT, Claude, Gemini, Groq, OpenRouter, or Codex. Use leftover free tokens on one real job: a ready outreach row, a LinkedIn post, an approved package, or a Client Desk task. Then push the result back with the ingest commands. Do not paste broker passwords, client secrets, the ingest token into a public chat, or private user data into a free tier.",
    category: "AGENCY",
    priority: "HIGH",
    dueTime: "19:30",
  },
];

function parseDueTime(value: string | undefined) {
  const dueTime = (value || "").trim();
  if (!dueTime) return "";
  if (!isDueTime(dueTime)) throw new HttpError(400, "Use a HH:MM time");
  return dueTime;
}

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
  dueTime: string;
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
    dueTime: row.dueTime || "",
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
          dueTime: item.dueTime,
          active: item.category !== "TRADING",
          sortOrder,
        };
      }),
      skipDuplicates: true,
    });
  }
  await reframeOutreachLeadsTemplate(ownerId);
  await syncManagedDailyTemplates(ownerId);
}

const MANAGED_DAILY_KEYS = DEFAULT_DAILY_TEMPLATES.map((item) => item.key);

async function syncManagedDailyTemplates(ownerId: string) {
  for (const key of MANAGED_DAILY_KEYS) {
    const next = DEFAULT_DAILY_TEMPLATES.find((item) => item.key === key);
    if (!next) continue;
    const current = await prisma.dailyTaskTemplate.findFirst({ where: { ownerId, key } });
    if (!current) continue;
    const pauseTrading = next.category === "TRADING";
    if (
      current.title === next.title &&
      current.detail === next.detail &&
      current.dueTime === next.dueTime &&
      (!pauseTrading || !current.active)
    ) {
      continue;
    }
    await prisma.dailyTaskTemplate.update({
      where: { id: current.id },
      data: {
        title: next.title,
        detail: next.detail,
        category: next.category,
        priority: next.priority,
        dueTime: next.dueTime,
        active: pauseTrading ? false : current.active,
      },
    });
    await prisma.founderTodo.updateMany({
      where: { ownerId, routineKey: key, status: { not: "DONE" } },
      data: { title: next.title, detail: next.detail, category: next.category, priority: next.priority, dueTime: next.dueTime },
    });
  }
  await prisma.dailyTaskTemplate.updateMany({
    where: { ownerId, category: "TRADING", active: true },
    data: { active: false },
  });
  const timed = await prisma.dailyTaskTemplate.findMany({
    where: { ownerId },
    select: { key: true, dueTime: true },
  });
  for (const row of timed) {
    const next = DEFAULT_DAILY_TEMPLATES.find((item) => item.key === row.key);
    const dueTime = row.dueTime || next?.dueTime || "";
    if (!dueTime) continue;
    if (row.dueTime !== dueTime) {
      await prisma.dailyTaskTemplate.updateMany({ where: { ownerId, key: row.key }, data: { dueTime } });
    }
    await prisma.founderTodo.updateMany({
      where: { ownerId, routineKey: row.key, dueTime: "", status: { not: "DONE" } },
      data: { dueTime },
    });
  }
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
      await prisma.founderTodo.updateMany({
        where: { ownerId, routineKey: item.key, routineDate: dueDate, status: { not: "DONE" } },
        data: {
          title: item.title,
          detail: item.detail,
          category: item.category,
          priority: item.priority,
          dueTime: item.dueTime || "",
        },
      });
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
        dueTime: item.dueTime || "",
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
  dueTime?: string;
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
      dueTime: parseDueTime(input.dueTime),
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
    dueTime?: string;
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
  if (input.dueTime !== undefined) data.dueTime = parseDueTime(input.dueTime);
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
