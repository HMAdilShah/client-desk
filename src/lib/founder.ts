import type { TodoCategory, TodoPriority, TodoStatus } from "@prisma/client";
import { HttpError, type SessionUser } from "./auth";
import { generateTodayRepeatingTasks, listDailyTemplates } from "./daily-tasks";
import {
  dateOnlyToDate,
  dateToISODate,
  formatLongDate,
  greeting,
  isISODate,
  karachiDate,
  karachiDayBounds,
  previousWorkingDay,
  weekdayLabel,
} from "./dates";
import { prisma } from "./db";
import { listDemoOutreach, seedTodayDemoOutreach, syncOutreachFromTodo } from "./demo-outreach";
import { dailyProductForDate } from "./daily-product";
import { tradeSignalsEnabled } from "./founder-prefs";
import { listFounderWork, seedFounderWork } from "./founder-work";
import {
  TODO_CATEGORY_LABEL,
  TODO_PRIORITY_LABEL,
  TODO_STATUS_LABEL,
  parseCategory,
  parsePriority,
  parseStatus,
} from "./founder-meta";
import { ensureFounderSchema } from "./founder-schema";
import { PRIORITY_LABEL, STATUS_LABEL, TERMINAL, hasDirectContact } from "./labels";
import { ensureTodayGenericLinkedInPost } from "./linkedin-draft";
import { LINKEDIN_PROFILE_URL, linkedInIdeasForDate } from "./linkedin-ideas";
import { getTodayLinkedInPost } from "./linkedin-post";
import { isDueTime, outreachWindow } from "./outreach-time";
import { listDashboardTradeSignals } from "./trade-signals";
import type {
  DayMetricsJSON,
  FounderDashboardJSON,
  FounderTodoJSON,
  OutreachLeadJSON,
  OutreachStatsJSON,
  TeamPersonJSON,
  TodoCategoryKey,
  TodoPriorityKey,
  TodoStatusKey,
} from "./types";
import { mailLink, telLink, whatsAppLink } from "./urls";

export { TODO_CATEGORY_LABEL, TODO_PRIORITY_LABEL, TODO_STATUS_LABEL };
export { DEFAULT_DAILY_TEMPLATES as DAILY_ROUTINE } from "./daily-tasks";

function requireFounder(actor: SessionUser) {
  if (actor.role !== "ADMIN") throw new HttpError(403, "Only an admin can open the founder dashboard");
}

async function readyFounder(actor: SessionUser) {
  requireFounder(actor);
  await ensureFounderSchema();
}

function toTodoJSON(
  row: {
    id: string;
    title: string;
    detail: string;
    category: TodoCategory;
    priority: TodoPriority;
    status: TodoStatus;
    dueDate: Date | null;
    dueTime: string;
    routineKey: string | null;
    completedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
    linkedUser: { id: string; name: string } | null;
  },
  today: string,
): FounderTodoJSON {
  const dueDate = row.dueDate ? dateToISODate(row.dueDate) : null;
  const carriedOver = row.status !== "DONE" && Boolean(dueDate && dueDate < today);
  return {
    id: row.id,
    title: row.title,
    detail: row.detail,
    category: row.category,
    categoryLabel: TODO_CATEGORY_LABEL[row.category],
    priority: row.priority,
    priorityLabel: TODO_PRIORITY_LABEL[row.priority],
    status: row.status,
    statusLabel: TODO_STATUS_LABEL[row.status],
    dueDate,
    dueTime: row.dueTime || "",
    activityLabel: activityLabel(row.routineKey, row.category),
    linkedUser: row.linkedUser,
    routineKey: row.routineKey,
    completedAt: row.completedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    carriedOver,
    carriedFrom: carriedOver ? dueDate : null,
  };
}

const todoInclude = { linkedUser: { select: { id: true, name: true } } } as const;

export async function listFounderTodos(actor: SessionUser): Promise<FounderTodoJSON[]> {
  await readyFounder(actor);
  const today = karachiDate();
  const rows = await prisma.founderTodo.findMany({
    where: { ownerId: actor.id },
    include: todoInclude,
    orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
  });
  return sortTodos(rows.map((row) => toTodoJSON(row, today)));
}

const STATUS_RANK: Record<TodoStatusKey, number> = { PENDING: 0, IN_PROGRESS: 1, DONE: 2 };
const PRIORITY_RANK: Record<TodoPriorityKey, number> = { HIGH: 0, MEDIUM: 1, LOW: 2 };

function sortTodos(rows: FounderTodoJSON[]) {
  return [...rows].sort((a, b) => {
    if (STATUS_RANK[a.status] !== STATUS_RANK[b.status]) return STATUS_RANK[a.status] - STATUS_RANK[b.status];
    if (PRIORITY_RANK[a.priority] !== PRIORITY_RANK[b.priority]) return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
    if ((a.dueTime || "99:99") !== (b.dueTime || "99:99")) return (a.dueTime || "99:99").localeCompare(b.dueTime || "99:99");
    return (a.dueDate || "9999").localeCompare(b.dueDate || "9999");
  });
}

function activityLabel(routineKey: string | null, category: TodoCategory) {
  if (routineKey === "linkedin-post") return "LinkedIn post";
  if (routineKey === "outreach-leads" || routineKey === "inbound-agency-partners") return "New outreach";
  if (routineKey === "outreach-followups") return "Follow-up";
  if (routineKey === "outreach-uae") return "Reply check";
  if (routineKey === "inbound-app-teardown") return "App rescue note";
  if (routineKey === "inbound-hardware-suppliers") return "Supplier outreach";
  if (routineKey === "azam-report" || routineKey === "team-performance") return "Team review";
  if (routineKey === "inbound-short-reel") return "Short video";
  if (routineKey === "inbound-seo-calculator") return "Website tool";
  if (routineKey === "inbound-flutter-oss") return "Open source";
  if (routineKey === "ai-signup-flow") return "AI signup";
  if (routineKey === "ai-use-tokens") return "AI tokens";
  if (category === "OUTREACH") return "Outreach send";
  return TODO_CATEGORY_LABEL[category];
}

function parseDueTime(value: string | null | undefined) {
  const dueTime = (value || "").trim();
  if (!dueTime) return "";
  if (!isDueTime(dueTime)) throw new HttpError(400, "Use a HH:MM time");
  return dueTime;
}

export type TodoWrite = {
  title?: string;
  detail?: string;
  category?: string;
  priority?: string;
  status?: string;
  dueDate?: string | null;
  dueTime?: string | null;
  linkedUserId?: string | null;
  routineKey?: string | null;
  routineDate?: string | null;
};

export type IngestTodoResult = {
  title: string;
  result: "created" | "skipped";
  id: string;
  todo: FounderTodoJSON;
  reason?: string;
};

async function assertLinkedUser(id: string | null | undefined) {
  if (!id) return null;
  const person = await prisma.user.findFirst({
    where: { id, role: { in: ["ADMIN", "MEMBER"] } },
    select: { id: true },
  });
  if (!person) throw new HttpError(400, "That teammate does not exist");
  return person.id;
}

function cleanTodoWrite(input: TodoWrite) {
  const title = (input.title || "").trim();
  if (!title) throw new HttpError(400, "Write the task");
  if (title.length > 240) throw new HttpError(400, "Keep the title under 240 characters");
  const detail = (input.detail || "").trim();
  if (detail.length > 4000) throw new HttpError(400, "Keep the detail under 4000 characters");
  const dueDate = input.dueDate ? input.dueDate : karachiDate();
  if (!isISODate(dueDate)) throw new HttpError(400, "Use a YYYY-MM-DD date");
  const routineKey = (input.routineKey || "").trim() || null;
  if (routineKey && routineKey.length > 80) throw new HttpError(400, "Keep the routine key under 80 characters");
  const routineDate = (input.routineDate || dueDate).trim();
  if (routineKey && !isISODate(routineDate)) throw new HttpError(400, "Use a YYYY-MM-DD routine date");
  return {
    title,
    detail,
    category: parseCategory(input.category),
    priority: parsePriority(input.priority),
    status: parseStatus(input.status),
    dueDate,
    dueTime: parseDueTime(input.dueTime),
    linkedUserId: input.linkedUserId,
    routineKey,
    routineDate: routineKey ? routineDate : null,
  };
}

async function findDuplicateTodo(ownerId: string, input: ReturnType<typeof cleanTodoWrite>) {
  if (input.routineKey && input.routineDate) {
    const byRoutine = await prisma.founderTodo.findFirst({
      where: {
        ownerId,
        routineKey: input.routineKey,
        routineDate: dateOnlyToDate(input.routineDate),
      },
      include: todoInclude,
    });
    if (byRoutine) return byRoutine;
  }
  if (input.dueDate) {
    return prisma.founderTodo.findFirst({
      where: {
        ownerId,
        title: input.title,
        dueDate: dateOnlyToDate(input.dueDate),
      },
      include: todoInclude,
    });
  }
  return null;
}

export async function createFounderTodo(actor: SessionUser, input: TodoWrite): Promise<FounderTodoJSON> {
  await readyFounder(actor);
  const cleaned = cleanTodoWrite(input);
  const row = await prisma.founderTodo.create({
    data: {
      ownerId: actor.id,
      title: cleaned.title,
      detail: cleaned.detail,
      category: cleaned.category,
      priority: cleaned.priority,
      status: cleaned.status,
      dueDate: cleaned.dueDate ? dateOnlyToDate(cleaned.dueDate) : null,
      dueTime: cleaned.dueTime,
      linkedUserId: await assertLinkedUser(cleaned.linkedUserId),
      routineKey: cleaned.routineKey,
      routineDate: cleaned.routineDate ? dateOnlyToDate(cleaned.routineDate) : null,
      completedAt: cleaned.status === "DONE" ? new Date() : null,
    },
    include: todoInclude,
  });
  return toTodoJSON(row, karachiDate());
}

export function parseIngestTodoBody(body: unknown): TodoWrite[] {
  const list = Array.isArray(body)
    ? body
    : body && typeof body === "object" && Array.isArray((body as { tasks?: unknown }).tasks)
      ? (body as { tasks: unknown[] }).tasks
      : body && typeof body === "object" && Array.isArray((body as { items?: unknown }).items)
        ? (body as { items: unknown[] }).items
        : body && typeof body === "object" && "title" in (body as object)
          ? [body]
          : null;
  if (!list) throw new HttpError(400, "Send a task object or an array of tasks");
  if (list.length === 0) throw new HttpError(400, "Send at least one task");
  if (list.length > 200) throw new HttpError(400, "Send at most 200 tasks at a time");
  return list as TodoWrite[];
}

export async function ingestFounderTodos(
  actor: SessionUser,
  items: TodoWrite[],
): Promise<{ created: number; skipped: number; results: IngestTodoResult[] }> {
  await readyFounder(actor);
  const today = karachiDate();
  const results: IngestTodoResult[] = [];
  let created = 0;
  let skipped = 0;
  for (const item of items) {
    const cleaned = cleanTodoWrite(item);
    const existing = await findDuplicateTodo(actor.id, cleaned);
    if (existing) {
      skipped += 1;
      results.push({
        title: existing.title,
        result: "skipped",
        id: existing.id,
        todo: toTodoJSON(existing, today),
        reason: cleaned.routineKey ? "Duplicate routine task" : "Duplicate title and due date",
      });
      continue;
    }
    const todo = await createFounderTodo(actor, {
      ...item,
      title: cleaned.title,
      detail: cleaned.detail,
      dueDate: cleaned.dueDate,
      routineKey: cleaned.routineKey,
      routineDate: cleaned.routineDate,
    });
    created += 1;
    results.push({ title: todo.title, result: "created", id: todo.id, todo });
  }
  return { created, skipped, results };
}

export async function updateFounderTodo(actor: SessionUser, id: string, input: TodoWrite): Promise<FounderTodoJSON> {
  await readyFounder(actor);
  const current = await prisma.founderTodo.findFirst({ where: { id, ownerId: actor.id } });
  if (!current) throw new HttpError(404, "That task is gone");
  const data: {
    title?: string;
    detail?: string;
    category?: TodoCategory;
    priority?: TodoPriority;
    status?: TodoStatus;
    dueDate?: Date | null;
    dueTime?: string;
    linkedUserId?: string | null;
    completedAt?: Date | null;
  } = {};
  if (input.title !== undefined) {
    const title = input.title.trim();
    if (!title) throw new HttpError(400, "Write the task");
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
  if (input.status !== undefined) {
    data.status = parseStatus(input.status);
    data.completedAt = data.status === "DONE" ? current.completedAt ?? new Date() : null;
  }
  if (input.dueDate !== undefined) data.dueDate = input.dueDate ? dateOnlyToDate(input.dueDate) : null;
  if (input.dueTime !== undefined) data.dueTime = parseDueTime(input.dueTime);
  if (input.linkedUserId !== undefined) data.linkedUserId = await assertLinkedUser(input.linkedUserId);
  const row = await prisma.founderTodo.update({ where: { id }, data, include: todoInclude });
  if (input.status !== undefined) {
    await syncOutreachFromTodo(row.id, row.status, row.completedAt);
  }
  return toTodoJSON(row, karachiDate());
}

export async function deleteFounderTodo(actor: SessionUser, id: string): Promise<void> {
  await readyFounder(actor);
  const current = await prisma.founderTodo.findFirst({ where: { id, ownerId: actor.id }, select: { id: true } });
  if (!current) throw new HttpError(404, "That task is gone");
  await prisma.founderTodo.delete({ where: { id } });
}

export async function loadTodayRoutine(actor: SessionUser): Promise<{ added: number; skipped: number; todos: FounderTodoJSON[] }> {
  await readyFounder(actor);
  const result = await generateTodayRepeatingTasks(actor.id);
  return { ...result, todos: await listFounderTodos(actor) };
}

async function ensureDailyFounderState(actor: SessionUser) {
  await generateTodayRepeatingTasks(actor.id);
  await seedTodayDemoOutreach(actor.id);
  await seedFounderWork(actor.id);
  await backfillTodoTimes(actor.id);
  await ensureTodayGenericLinkedInPost();
}

async function backfillTodoTimes(ownerId: string) {
  const rows = await prisma.founderTodo.findMany({
    where: { ownerId, status: { not: "DONE" }, dueTime: "" },
    select: { id: true, title: true, detail: true, category: true, routineKey: true },
  });
  const templates = await prisma.dailyTaskTemplate.findMany({
    where: { ownerId },
    select: { key: true, dueTime: true },
  });
  const timeByKey = new Map(templates.map((row) => [row.key, row.dueTime]));
  for (const row of rows) {
    const fromTemplate = row.routineKey ? timeByKey.get(row.routineKey) : "";
    const fromArea = row.category === "OUTREACH" ? outreachWindow(row.detail || row.title).start : "";
    const fallback = row.category === "TEAM" ? "09:30" : row.category === "AGENCY" ? "12:30" : row.category === "OUTREACH" ? "10:30" : "11:00";
    const dueTime = fromTemplate || fromArea || fallback;
    await prisma.founderTodo.update({ where: { id: row.id }, data: { dueTime } });
  }
}

function hoursLabel(checkInAt: Date | null | undefined, checkOutAt: Date | null | undefined): string | null {
  if (!checkInAt || !checkOutAt) return null;
  const ms = checkOutAt.getTime() - checkInAt.getTime();
  if (ms <= 0) return null;
  const minutes = Math.round(ms / 60000);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return hours ? `${hours}h ${rest}m` : `${rest}m`;
}

function reportKindFor(person: { duty: string; name: string; email: string }): "outreach" | "developer" {
  if (person.duty === "OUTREACH") return "outreach";
  const haystack = `${person.name} ${person.email}`.toLowerCase();
  if (haystack.includes("iqra")) return "outreach";
  return "developer";
}

export async function markReportReviewed(
  actor: SessionUser,
  input: { subjectId: string; workDate: string; note?: string },
) {
  await readyFounder(actor);
  const person = await prisma.user.findFirst({
    where: { id: input.subjectId, role: { in: ["ADMIN", "MEMBER"] } },
    select: { id: true },
  });
  if (!person) throw new HttpError(400, "That teammate does not exist");
  const workDate = dateOnlyToDate(input.workDate);
  const note = (input.note || "").trim().slice(0, 1000);
  await prisma.reportReview.upsert({
    where: { reviewerId_subjectId_workDate: { reviewerId: actor.id, subjectId: person.id, workDate } },
    create: { reviewerId: actor.id, subjectId: person.id, workDate, note },
    update: { note, reviewedAt: new Date() },
  });
  return founderDashboard(actor);
}

function bodyHas(acts: { body: string }[], text: string) {
  return acts.filter((activity) => activity.body.includes(text)).length;
}

function toOutreachLead(lead: {
  id: string;
  clientName: string;
  company: string;
  location: string;
  priority: string;
  status: string;
  nextFollowUp: Date | null;
  email: string;
  phone: string;
  whatsapp: string;
  assignee: { name: string } | null;
}): OutreachLeadJSON {
  return {
    id: lead.id,
    clientName: lead.clientName,
    company: lead.company,
    location: lead.location,
    priority: PRIORITY_LABEL[lead.priority] || lead.priority,
    status: STATUS_LABEL[lead.status] || lead.status,
    nextFollowUp: lead.nextFollowUp ? dateToISODate(lead.nextFollowUp) : null,
    email: lead.email,
    phone: lead.phone,
    whatsapp: lead.whatsapp,
    hasDirectContact: hasDirectContact(lead),
    assignee: lead.assignee?.name ?? null,
    whatsappHref: whatsAppLink(lead.whatsapp || lead.phone),
    emailHref: mailLink(lead.email),
    phoneHref: telLink(lead.phone),
  };
}

function hasEmail(lead: { email: string }) {
  return Boolean(lead.email.trim());
}

function hasPhoneOrWhatsApp(lead: { phone: string; whatsapp: string }) {
  return Boolean(lead.phone.trim() || lead.whatsapp.trim());
}

function channelStats(
  leads: { status: string; email: string; phone: string; whatsapp: string }[],
  match: (lead: { email: string; phone: string; whatsapp: string }) => boolean,
) {
  const scoped = leads.filter(match);
  const remaining = scoped.filter((lead) => lead.status === "TO_CONTACT").length;
  return { total: scoped.length, done: scoped.length - remaining, remaining };
}

function outreachStatsFrom(
  leads: { status: string; email: string; phone: string; whatsapp: string }[],
): OutreachStatsJSON {
  const remaining = leads.filter((lead) => lead.status === "TO_CONTACT").length;
  return {
    total: leads.length,
    done: leads.length - remaining,
    remaining,
    email: channelStats(leads, hasEmail),
    directContact: channelStats(leads, hasPhoneOrWhatsApp),
  };
}

async function dayMetrics(
  userId: string,
  date: string,
  leads: {
    id: string;
    clientName: string;
    assigneeId: string | null;
    status: string;
    dateAdded: Date;
    nextFollowUp: Date | null;
    shares: { userId: string }[];
  }[],
  activities: {
    id: string;
    userId: string | null;
    kind: string;
    body: string;
    createdAt: Date;
    leadId: string;
    lead: { clientName: string };
  }[],
  reports: {
    id: string;
    userId: string;
    workDate: Date;
    body: string;
    voiceMime: string;
    updatedAt: Date;
    project: { name: string } | null;
  }[],
  attendance: {
    userId: string;
    workDate: Date;
    checkInAt: Date | null;
    checkOutAt: Date | null;
  }[],
  reviews: { subjectId: string; workDate: Date; reviewedAt: Date }[],
  today: string,
): Promise<DayMetricsJSON> {
  const bounds = karachiDayBounds(date);
  const mineLeads = leads.filter(
    (lead) => lead.assigneeId === userId || lead.shares.some((share) => share.userId === userId),
  );
  const acts = activities.filter(
    (activity) => activity.userId === userId && activity.createdAt >= bounds.start && activity.createdAt < bounds.end,
  );
  const dayReports = reports.filter((row) => row.userId === userId && dateToISODate(row.workDate) === date);
  const dayAttendance = attendance.find((row) => row.userId === userId && dateToISODate(row.workDate) === date);
  const review = reviews.find((row) => row.subjectId === userId && dateToISODate(row.workDate) === date);
  const overdueFollowUps = mineLeads.filter((lead) => {
    if (TERMINAL.has(lead.status) || !lead.nextFollowUp) return false;
    return dateToISODate(lead.nextFollowUp) < today;
  }).length;

  return {
    date,
    dateLabel: weekdayLabel(date),
    leadsAdded: acts.filter((activity) => activity.body.includes("Added this lead")).length,
    leadsAssigned: mineLeads.filter((lead) => lead.dateAdded >= bounds.start && lead.dateAdded < bounds.end).length,
    leadsContacted: bodyHas(acts, "Marked contacted") + bodyHas(acts, "→ Contacted"),
    statusUpdates: acts.filter((activity) => activity.kind === "status" || activity.body.includes("Status:")).length,
    replies: bodyHas(acts, "Logged a reply") + bodyHas(acts, "→ Replied"),
    proposals: bodyHas(acts, "Proposal sent"),
    won: bodyHas(acts, "→ Won"),
    overdueFollowUps,
    activityCount: acts.length,
    checkedIn: Boolean(dayAttendance?.checkInAt),
    checkInAt: dayAttendance?.checkInAt?.toISOString() ?? null,
    checkOutAt: dayAttendance?.checkOutAt?.toISOString() ?? null,
    hoursLabel: hoursLabel(dayAttendance?.checkInAt, dayAttendance?.checkOutAt),
    reports: dayReports.map((row) => ({
      id: row.id,
      projectName: row.project?.name ?? "",
      body: row.body,
      hasVoice: Boolean(row.voiceMime),
      updatedAt: row.updatedAt.toISOString(),
    })),
    activities: acts.slice(0, 8).map((activity) => ({
      id: activity.id,
      kind: activity.kind,
      body: activity.body,
      createdAt: activity.createdAt.toISOString(),
      leadId: activity.leadId,
      clientName: activity.lead.clientName,
    })),
    reviewed: Boolean(review),
    reviewedAt: review?.reviewedAt.toISOString() ?? null,
  };
}

function matchesAzam(person: { name: string; email: string }) {
  return person.name.toLowerCase().includes("azam") || person.email.toLowerCase().includes("azam");
}

export async function founderDashboard(actor: SessionUser): Promise<FounderDashboardJSON> {
  await readyFounder(actor);
  await ensureDailyFounderState(actor);
  const today = karachiDate();
  const previous = previousWorkingDay(today);
  const previousBounds = karachiDayBounds(previous);
  const todayBounds = karachiDayBounds(today);
  const rangeStart = previousBounds.start < todayBounds.start ? previousBounds.start : todayBounds.start;

  const [todos, people, leads, activities, reports, attendance, reviews, demoOutreach, workApprovals, dailyTemplates, linkedinPost, tradeSignals, signalsOn] = await Promise.all([
    prisma.founderTodo.findMany({
      where: { ownerId: actor.id },
      include: todoInclude,
      orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
    }),
    prisma.user.findMany({
      where: { role: { in: ["ADMIN", "MEMBER"] } },
      orderBy: { name: "asc" },
      select: { id: true, name: true, email: true, role: true, duty: true },
    }),
    prisma.lead.findMany({
      select: {
        id: true,
        clientName: true,
        company: true,
        location: true,
        priority: true,
        status: true,
        dateAdded: true,
        nextFollowUp: true,
        email: true,
        phone: true,
        whatsapp: true,
        assigneeId: true,
        createdAt: true,
        assignee: { select: { name: true } },
        shares: { select: { userId: true } },
      },
    }),
    prisma.activity.findMany({
      where: { createdAt: { gte: rangeStart }, kind: { not: "import" } },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        userId: true,
        kind: true,
        body: true,
        createdAt: true,
        leadId: true,
        lead: { select: { clientName: true } },
      },
    }),
    prisma.workReport.findMany({
      where: { workDate: { in: [dateOnlyToDate(previous), dateOnlyToDate(today)] } },
      include: { project: { select: { name: true } } },
    }),
    prisma.attendance.findMany({
      where: { workDate: { in: [dateOnlyToDate(previous), dateOnlyToDate(today)] } },
      select: { userId: true, workDate: true, checkInAt: true, checkOutAt: true },
    }),
    prisma.reportReview.findMany({
      where: { reviewerId: actor.id, workDate: { in: [dateOnlyToDate(previous), dateOnlyToDate(today)] } },
      select: { subjectId: true, workDate: true, reviewedAt: true },
    }),
    listDemoOutreach(actor.id),
    listFounderWork(actor.id),
    listDailyTemplates(actor),
    getTodayLinkedInPost(),
    listDashboardTradeSignals(),
    tradeSignalsEnabled(actor.id),
  ]);

  const todoJSON = sortTodos(todos.map((row) => toTodoJSON(row, today)));
  const teammates = people.filter((person) => person.id !== actor.id);

  async function pack(person: (typeof people)[number]): Promise<TeamPersonJSON> {
    const [prevMetrics, todayMetrics] = await Promise.all([
      dayMetrics(person.id, previous, leads, activities, reports, attendance, reviews, today),
      dayMetrics(person.id, today, leads, activities, reports, attendance, reviews, today),
    ]);
    return {
      id: person.id,
      name: person.name,
      email: person.email,
      role: person.role,
      duty: person.duty,
      reportKind: reportKindFor(person),
      previous: prevMetrics,
      today: todayMetrics,
      actions: todoJSON.filter((todo) => todo.linkedUser?.id === person.id),
    };
  }

  const packed = await Promise.all(teammates.map(pack));
  const azamPerson = packed.find((person) => matchesAzam(person)) ?? null;
  const dutyRank = { OUTREACH: 0, ALL: 1, DELIVERY: 2 } as const;
  const team = packed
    .filter((person) => person.id !== azamPerson?.id)
    .sort((a, b) => dutyRank[a.duty] - dutyRank[b.duty] || a.name.localeCompare(b.name));

  const open = leads.filter((lead) => !TERMINAL.has(lead.status));
  const overdue = open
    .filter((lead) => lead.nextFollowUp && dateToISODate(lead.nextFollowUp) < today)
    .sort((a, b) => dateToISODate(a.nextFollowUp!).localeCompare(dateToISODate(b.nextFollowUp!)))
    .slice(0, 8)
    .map(toOutreachLead);
  const dueToday = open
    .filter((lead) => lead.nextFollowUp && dateToISODate(lead.nextFollowUp) === today)
    .slice(0, 8)
    .map(toOutreachLead);
  const highPriority = leads
    .filter((lead) => lead.priority === "HIGH" && lead.status === "TO_CONTACT" && hasDirectContact(lead))
    .sort((a, b) => b.dateAdded.getTime() - a.dateAdded.getTime())
    .slice(0, 8)
    .map(toOutreachLead);

  return {
    today,
    todayLabel: weekdayLabel(today),
    previousWorkingDay: previous,
    previousWorkingDayLabel: weekdayLabel(previous),
    greeting: greeting(),
    dateLabel: formatLongDate(),
    todos: todoJSON,
    people: teammates.map((person) => ({ id: person.id, name: person.name, duty: person.duty })),
    azam: azamPerson,
    team,
    outreach: { overdue, dueToday, highPriority },
    outreachStats: outreachStatsFrom(leads),
    tradingTodos: todoJSON.filter((todo) => todo.category === "TRADING"),
    demoOutreach,
    workApprovals,
    tradeSignalsOn: signalsOn,
    dailyProduct: dailyProductForDate(today),
    dailyTemplates,
    linkedin: {
      profileUrl: LINKEDIN_PROFILE_URL,
      ideas: linkedInIdeasForDate(today),
      post: linkedinPost,
    },
    tradeSignals,
    taskCounts: {
      today: todoJSON.filter((todo) => todo.dueDate === today && todo.category !== "TRADING").length,
      carriedOver: todoJSON.filter((todo) => todo.carriedOver && todo.category !== "TRADING").length,
      open: todoJSON.filter((todo) => todo.status !== "DONE" && todo.category !== "TRADING").length,
      doneToday: todoJSON.filter((todo) => todo.status === "DONE" && todo.dueDate === today && todo.category !== "TRADING").length,
    },
  };
}
