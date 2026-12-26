import type { TodoCategory, TodoPriority, TodoStatus } from "@prisma/client";
import { HttpError, type SessionUser } from "./auth";
import {
  dateOnlyToDate,
  dateToISODate,
  formatLongDate,
  greeting,
  karachiDate,
  karachiDayBounds,
  previousWorkingDay,
  weekdayLabel,
} from "./dates";
import { prisma } from "./db";
import { ensureFounderSchema } from "./founder-schema";
import { PRIORITY_LABEL, STATUS_LABEL, TERMINAL, hasDirectContact } from "./labels";
import type {
  DayMetricsJSON,
  FounderDashboardJSON,
  FounderTodoJSON,
  OutreachLeadJSON,
  TeamPersonJSON,
  TodoCategoryKey,
  TodoPriorityKey,
  TodoStatusKey,
} from "./types";
import { mailLink, telLink, whatsAppLink } from "./urls";

export const TODO_CATEGORY_LABEL: Record<TodoCategoryKey, string> = {
  TRADING: "Trading (Exness)",
  OUTREACH: "Client Outreach",
  TEAM: "Team & Reports",
  AGENCY: "ZephyrSols & Agency",
  GENERAL: "General",
};

export const TODO_PRIORITY_LABEL: Record<TodoPriorityKey, string> = {
  HIGH: "High",
  MEDIUM: "Medium",
  LOW: "Low",
};

export const TODO_STATUS_LABEL: Record<TodoStatusKey, string> = {
  PENDING: "Pending",
  IN_PROGRESS: "In Progress",
  DONE: "Done",
};

const CATEGORIES = new Set<string>(Object.keys(TODO_CATEGORY_LABEL));
const PRIORITIES = new Set<string>(Object.keys(TODO_PRIORITY_LABEL));
const STATUSES = new Set<string>(Object.keys(TODO_STATUS_LABEL));

export const DAILY_ROUTINE: {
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
    detail: "Daily Dubai/UAE demo-site WhatsApp pitches.",
    category: "OUTREACH",
    priority: "HIGH",
  },
  {
    key: "azam-report",
    title: "Review Azam's previous working day and today report",
    detail: "Compare Azam's previous working day with today, then log any action.",
    category: "TEAM",
    priority: "HIGH",
  },
  {
    key: "team-performance",
    title: "Review team performance and actions",
    detail: "Check Iqra, Adnan, Hassan, and the rest of the team, then clear blockers and approvals.",
    category: "TEAM",
    priority: "HIGH",
  },
];

function requireFounder(actor: SessionUser) {
  if (actor.role !== "ADMIN") throw new HttpError(403, "Only an admin can open the founder dashboard");
}

async function readyFounder(actor: SessionUser) {
  requireFounder(actor);
  await ensureFounderSchema();
}

function parseCategory(value: string | undefined, fallback: TodoCategoryKey = "GENERAL"): TodoCategoryKey {
  const key = (value || fallback).trim().toUpperCase().replace(/\s+/g, "_");
  if (key === "TRADING_(EXNESS)" || key === "TRADING_EXNESS") return "TRADING";
  if (key === "CLIENT_OUTREACH") return "OUTREACH";
  if (key === "TEAM_&_REPORTS" || key === "TEAM_AND_REPORTS") return "TEAM";
  if (key === "ZEPHYRSOLS_&_AGENCY" || key === "ZEPHYRSOLS") return "AGENCY";
  if (!CATEGORIES.has(key)) throw new HttpError(400, "Unknown category");
  return key as TodoCategoryKey;
}

function parsePriority(value: string | undefined, fallback: TodoPriorityKey = "MEDIUM"): TodoPriorityKey {
  const raw = (value || fallback).trim().toUpperCase();
  const key = raw === "MED" ? "MEDIUM" : raw;
  if (!PRIORITIES.has(key)) throw new HttpError(400, "Unknown priority");
  return key as TodoPriorityKey;
}

function parseStatus(value: string | undefined, fallback: TodoStatusKey = "PENDING"): TodoStatusKey {
  const raw = (value || fallback).trim().toUpperCase().replace(/\s+/g, "_");
  if (!STATUSES.has(raw)) throw new HttpError(400, "Unknown status");
  return raw as TodoStatusKey;
}

function toTodoJSON(row: {
  id: string;
  title: string;
  detail: string;
  category: TodoCategory;
  priority: TodoPriority;
  status: TodoStatus;
  dueDate: Date | null;
  routineKey: string | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  linkedUser: { id: string; name: string } | null;
}): FounderTodoJSON {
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
    dueDate: row.dueDate ? dateToISODate(row.dueDate) : null,
    linkedUser: row.linkedUser,
    routineKey: row.routineKey,
    completedAt: row.completedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

const todoInclude = { linkedUser: { select: { id: true, name: true } } } as const;

export async function listFounderTodos(actor: SessionUser): Promise<FounderTodoJSON[]> {
  await readyFounder(actor);
  const rows = await prisma.founderTodo.findMany({
    where: { ownerId: actor.id },
    include: todoInclude,
    orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
  });
  return sortTodos(rows.map(toTodoJSON));
}

const STATUS_RANK: Record<TodoStatusKey, number> = { PENDING: 0, IN_PROGRESS: 1, DONE: 2 };
const PRIORITY_RANK: Record<TodoPriorityKey, number> = { HIGH: 0, MEDIUM: 1, LOW: 2 };

function sortTodos(rows: FounderTodoJSON[]) {
  return [...rows].sort((a, b) => {
    if (STATUS_RANK[a.status] !== STATUS_RANK[b.status]) return STATUS_RANK[a.status] - STATUS_RANK[b.status];
    if (PRIORITY_RANK[a.priority] !== PRIORITY_RANK[b.priority]) return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
    return (a.dueDate || "9999").localeCompare(b.dueDate || "9999");
  });
}

export type TodoWrite = {
  title?: string;
  detail?: string;
  category?: string;
  priority?: string;
  status?: string;
  dueDate?: string | null;
  linkedUserId?: string | null;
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

export async function createFounderTodo(actor: SessionUser, input: TodoWrite): Promise<FounderTodoJSON> {
  await readyFounder(actor);
  const title = (input.title || "").trim();
  if (!title) throw new HttpError(400, "Write the task");
  if (title.length > 240) throw new HttpError(400, "Keep the title under 240 characters");
  const detail = (input.detail || "").trim();
  if (detail.length > 4000) throw new HttpError(400, "Keep the detail under 4000 characters");
  const status = parseStatus(input.status);
  const row = await prisma.founderTodo.create({
    data: {
      ownerId: actor.id,
      title,
      detail,
      category: parseCategory(input.category),
      priority: parsePriority(input.priority),
      status,
      dueDate: input.dueDate ? dateOnlyToDate(input.dueDate) : dateOnlyToDate(karachiDate()),
      linkedUserId: await assertLinkedUser(input.linkedUserId),
      completedAt: status === "DONE" ? new Date() : null,
    },
    include: todoInclude,
  });
  return toTodoJSON(row);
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
  if (input.linkedUserId !== undefined) data.linkedUserId = await assertLinkedUser(input.linkedUserId);
  const row = await prisma.founderTodo.update({ where: { id }, data, include: todoInclude });
  return toTodoJSON(row);
}

export async function deleteFounderTodo(actor: SessionUser, id: string): Promise<void> {
  await readyFounder(actor);
  const current = await prisma.founderTodo.findFirst({ where: { id, ownerId: actor.id }, select: { id: true } });
  if (!current) throw new HttpError(404, "That task is gone");
  await prisma.founderTodo.delete({ where: { id } });
}

export async function loadTodayRoutine(actor: SessionUser): Promise<{ added: number; skipped: number; todos: FounderTodoJSON[] }> {
  await readyFounder(actor);
  const today = karachiDate();
  const dueDate = dateOnlyToDate(today);
  let added = 0;
  let skipped = 0;
  for (const item of DAILY_ROUTINE) {
    const existing = await prisma.founderTodo.findFirst({
      where: { ownerId: actor.id, routineKey: item.key, routineDate: dueDate },
      select: { id: true },
    });
    if (existing) {
      skipped += 1;
      continue;
    }
    await prisma.founderTodo.create({
      data: {
        ownerId: actor.id,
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
  return { added, skipped, todos: await listFounderTodos(actor) };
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
  const today = karachiDate();
  const previous = previousWorkingDay(today);
  const previousBounds = karachiDayBounds(previous);
  const todayBounds = karachiDayBounds(today);
  const rangeStart = previousBounds.start < todayBounds.start ? previousBounds.start : todayBounds.start;

  const [todos, people, leads, activities, reports, attendance, reviews] = await Promise.all([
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
  ]);

  const todoJSON = sortTodos(todos.map(toTodoJSON));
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
    tradingTodos: todoJSON.filter((todo) => todo.category === "TRADING"),
  };
}
