import { Prisma, type LeadStatus, type Platform, type Category, type Priority } from "@prisma/client";
import { HttpError, hashPassword, type SessionUser } from "./auth";
import {
  dateOnlyToDate,
  dateToISODate,
  formatDateOnly,
  greeting,
  formatLongDate,
  karachiDate,
  karachiWeekStart,
  noonUtc,
  suggestedFollowUp,
} from "./dates";
import { prisma } from "./db";
import {
  ALL_STATUSES,
  CATEGORY_LABEL,
  PLATFORM_LABEL,
  PRIORITY_LABEL,
  PRIORITY_RANK,
  STATUS_LABEL,
  TERMINAL,
  hasDirectContact,
  parseCategory,
  parsePlatform,
  parsePriority,
  parseStatus,
} from "./labels";
import type { DashboardJSON, LeadJSON, OutreachQueueLeadJSON, PersonJSON } from "./types";
import { isHttpUrl, mailLink, normalizeUrl, telLink, whatsAppLink } from "./urls";
import type { IngestLeadInput } from "./validators";

const leadInclude = {
  assignee: { select: { id: true, name: true, email: true } },
  shares: { select: { userId: true } },
  activities: {
    orderBy: { createdAt: "desc" as const },
    include: { user: { select: { id: true, name: true } } },
  },
} satisfies Prisma.LeadInclude;

type LeadRecord = Prisma.LeadGetPayload<{ include: typeof leadInclude }>;

function brief(value: string | null | undefined): string {
  const text = (value || "").replace(/\s+/g, " ").trim();
  if (!text) return "—";
  return text.length > 90 ? `${text.slice(0, 87)}…` : text;
}

export function toLeadJSON(lead: LeadRecord): LeadJSON {
  return {
    id: lead.id,
    dateAdded: lead.dateAdded.toISOString(),
    dateAddedOn: karachiDate(lead.dateAdded),
    platform: PLATFORM_LABEL[lead.platform],
    platformKey: lead.platform,
    postUrl: lead.postUrl,
    clientName: lead.clientName,
    company: lead.company,
    location: lead.location,
    need: lead.need,
    category: CATEGORY_LABEL[lead.category],
    categoryKey: lead.category,
    priority: PRIORITY_LABEL[lead.priority],
    priorityKey: lead.priority,
    budget: lead.budget,
    email: lead.email,
    phone: lead.phone,
    whatsapp: lead.whatsapp,
    linkedin: lead.linkedin,
    website: lead.website,
    otherSocials: lead.otherSocials,
    message: lead.message,
    status: STATUS_LABEL[lead.status],
    statusKey: lead.status,
    assignee: lead.assignee ? { id: lead.assignee.id, name: lead.assignee.name } : null,
    contactedOn: lead.contactedOn ? dateToISODate(lead.contactedOn) : null,
    lastActivityAt: lead.lastActivityAt?.toISOString() ?? null,
    nextFollowUp: lead.nextFollowUp ? dateToISODate(lead.nextFollowUp) : null,
    notes: lead.notes,
    hasDirectContact: hasDirectContact(lead),
    createdAt: lead.createdAt.toISOString(),
    updatedAt: lead.updatedAt.toISOString(),
    activities: lead.activities.map((activity) => ({
      id: activity.id,
      kind: activity.kind,
      body: activity.body,
      createdAt: activity.createdAt.toISOString(),
      by: activity.user?.name ?? null,
    })),
  };
}

async function reload(id: string): Promise<LeadJSON> {
  const lead = await prisma.lead.findUniqueOrThrow({ where: { id }, include: leadInclude });
  return toLeadJSON(lead);
}

function enumValue<T extends string>(parsed: string | null, label: string): T {
  if (!parsed) throw new HttpError(400, `Unknown ${label}`);
  return parsed as T;
}

function seesLead(actor: SessionUser | undefined, lead: { assigneeId: string | null; shares: { userId: string }[] }) {
  if (!actor || actor.role === "ADMIN") return true;
  if (actor.duty !== "OUTREACH") return false;
  return lead.assigneeId === actor.id || lead.shares.some((share) => share.userId === actor.id);
}

function outreachWhere(actor: SessionUser): Prisma.LeadWhereInput {
  return { OR: [{ assigneeId: actor.id }, { shares: { some: { userId: actor.id } } }] };
}

export async function listLeads(actor?: SessionUser): Promise<LeadJSON[]> {
  if (actor && actor.role !== "ADMIN" && actor.duty !== "OUTREACH") {
    throw new HttpError(403, "Leads are for the marketing manager");
  }
  const leads = await prisma.lead.findMany({
    where: actor?.duty === "OUTREACH" ? outreachWhere(actor) : undefined,
    orderBy: { dateAdded: "desc" },
    include: leadInclude,
  });
  return leads.map(toLeadJSON);
}

export async function getLead(id: string, actor?: SessionUser): Promise<LeadJSON> {
  const lead = await prisma.lead.findUnique({ where: { id }, include: leadInclude });
  if (!lead || !seesLead(actor, lead)) throw new HttpError(404, "Lead not found");
  return toLeadJSON(lead);
}

type LeadWrite = {
  clientName?: string;
  company?: string;
  location?: string;
  platform?: string;
  category?: string;
  priority?: string;
  status?: string;
  budget?: string;
  need?: string;
  email?: string;
  phone?: string;
  whatsapp?: string;
  linkedin?: string;
  website?: string;
  otherSocials?: string;
  message?: string;
  notes?: string;
  postUrl?: string | null;
  assigneeId?: string | null;
  contactedOn?: string | null;
  nextFollowUp?: string | null;
  dateAdded?: string;
};

export async function createLead(actor: SessionUser, input: LeadWrite): Promise<LeadJSON> {
  const postUrl = cleanPostUrl(input.postUrl);
  try {
    const created = await prisma.$transaction(async (tx) => {
      const lead = await tx.lead.create({
        data: {
          clientName: input.clientName || "Untitled lead",
          company: input.company || "",
          location: input.location || "",
          platform: enumValue<Platform>(parsePlatform(input.platform || "Other"), "platform"),
          category: enumValue<Category>(parseCategory(input.category || "Mobile app"), "category"),
          priority: enumValue<Priority>(parsePriority(input.priority || "Med"), "priority"),
          status: enumValue<LeadStatus>(parseStatus(input.status || "To contact"), "status"),
          budget: input.budget || "",
          need: input.need || "",
          email: input.email || "",
          phone: input.phone || "",
          whatsapp: input.whatsapp || "",
          linkedin: input.linkedin || "",
          website: input.website || "",
          otherSocials: input.otherSocials || "",
          message: input.message || "",
          notes: input.notes || "",
          postUrl,
          assigneeId: input.assigneeId || null,
          contactedOn: input.contactedOn ? noonUtc(input.contactedOn) : null,
          nextFollowUp: input.nextFollowUp ? dateOnlyToDate(input.nextFollowUp) : null,
          dateAdded: input.dateAdded ? noonUtc(input.dateAdded) : new Date(),
          lastActivityAt: new Date(),
        },
      });
      await tx.activity.create({
        data: {
          leadId: lead.id,
          userId: actor.id,
          kind: "update",
          body: "Added this lead.",
        },
      });
      return lead.id;
    });
    return reload(created);
  } catch (error) {
    throw mapPrisma(error);
  }
}

export async function updateLead(actor: SessionUser, id: string, patch: LeadWrite): Promise<LeadJSON> {
  const current = await prisma.lead.findUnique({ where: { id }, include: leadInclude });
  if (!current || !seesLead(actor, current)) throw new HttpError(404, "Lead not found");

  if (patch.assigneeId) {
    const person = await prisma.user.findUnique({ where: { id: patch.assigneeId }, select: { id: true } });
    if (!person) throw new HttpError(400, "That teammate does not exist");
  }

  const data: Prisma.LeadUpdateInput = {};
  const changes: string[] = [];

  const text = (
    key: "clientName" | "company" | "location" | "budget" | "need" | "email" | "phone" | "whatsapp" | "linkedin" | "website" | "otherSocials" | "message" | "notes",
    label: string,
  ) => {
    if (patch[key] === undefined) return;
    const value = patch[key] ?? "";
    if (value === current[key]) return;
    data[key] = value;
    changes.push(`${label}: ${brief(current[key])} → ${brief(value)}`);
  };

  text("clientName", "Name");
  text("company", "Company");
  text("location", "Location");
  text("budget", "Budget");
  text("need", "What they need");
  text("email", "Email");
  text("phone", "Phone");
  text("whatsapp", "WhatsApp");
  text("linkedin", "LinkedIn");
  text("website", "Website");
  text("otherSocials", "Other socials");
  text("message", "Outreach message");
  text("notes", "Notes");

  if (patch.platform !== undefined) {
    const key = enumValue<Platform>(parsePlatform(patch.platform), "platform");
    if (key !== current.platform) {
      data.platform = key;
      changes.push(`Platform: ${PLATFORM_LABEL[current.platform]} → ${PLATFORM_LABEL[key]}`);
    }
  }
  if (patch.category !== undefined) {
    const key = enumValue<Category>(parseCategory(patch.category), "category");
    if (key !== current.category) {
      data.category = key;
      changes.push(`Category: ${CATEGORY_LABEL[current.category]} → ${CATEGORY_LABEL[key]}`);
    }
  }
  if (patch.priority !== undefined) {
    const key = enumValue<Priority>(parsePriority(patch.priority), "priority");
    if (key !== current.priority) {
      data.priority = key;
      changes.push(`Priority: ${PRIORITY_LABEL[current.priority]} → ${PRIORITY_LABEL[key]}`);
    }
  }

  let nextStatus = current.status;
  if (patch.status !== undefined) {
    nextStatus = enumValue<LeadStatus>(parseStatus(patch.status), "status");
  }

  let nextFollow = current.nextFollowUp ? dateToISODate(current.nextFollowUp) : null;
  if (patch.nextFollowUp !== undefined) {
    nextFollow = patch.nextFollowUp;
  } else if (nextStatus !== current.status && nextStatus === "CONTACTED" && !nextFollow) {
    nextFollow = suggestedFollowUp();
  }
  if (nextStatus !== current.status && TERMINAL.has(nextStatus)) {
    nextFollow = null;
  }

  let nextContacted = current.contactedOn ? dateToISODate(current.contactedOn) : null;
  if (patch.contactedOn !== undefined) {
    nextContacted = patch.contactedOn;
  } else if (nextStatus === "CONTACTED" && !nextContacted && nextStatus !== current.status) {
    nextContacted = karachiDate();
  }

  if (nextStatus !== current.status) {
    data.status = nextStatus;
    changes.push(`Status: ${STATUS_LABEL[current.status]} → ${STATUS_LABEL[nextStatus]}`);
  }
  const currentFollow = current.nextFollowUp ? dateToISODate(current.nextFollowUp) : null;
  if (nextFollow !== currentFollow) {
    data.nextFollowUp = nextFollow ? dateOnlyToDate(nextFollow) : null;
    changes.push(`Next follow-up: ${currentFollow ? formatDateOnly(currentFollow) : "—"} → ${nextFollow ? formatDateOnly(nextFollow) : "—"}`);
  }
  if (nextContacted !== (current.contactedOn ? dateToISODate(current.contactedOn) : null)) {
    data.contactedOn = nextContacted ? noonUtc(nextContacted) : null;
    changes.push(`Contacted on: ${current.contactedOn ? formatDateOnly(dateToISODate(current.contactedOn)) : "—"} → ${nextContacted ? formatDateOnly(nextContacted) : "—"}`);
  }

  if (patch.assigneeId !== undefined && patch.assigneeId !== current.assigneeId) {
    data.assignee = patch.assigneeId ? { connect: { id: patch.assigneeId } } : { disconnect: true };
    const nextName = patch.assigneeId
      ? (await prisma.user.findUnique({ where: { id: patch.assigneeId }, select: { name: true } }))?.name || "Unknown"
      : "Unassigned";
    changes.push(`Assigned to: ${current.assignee?.name || "Unassigned"} → ${nextName}`);
  }

  if (patch.postUrl !== undefined) {
    const nextUrl = cleanPostUrl(patch.postUrl);
    if (nextUrl !== current.postUrl) {
      data.postUrl = nextUrl;
      changes.push(`Post URL: ${brief(current.postUrl)} → ${brief(nextUrl)}`);
    }
  }

  if (patch.dateAdded !== undefined) {
    const nextDay = karachiDate(noonUtc(patch.dateAdded));
    if (nextDay !== karachiDate(current.dateAdded)) {
      data.dateAdded = noonUtc(patch.dateAdded);
      changes.push(`Date added: ${formatDateOnly(karachiDate(current.dateAdded))} → ${formatDateOnly(nextDay)}`);
    }
  }

  if (changes.length === 0) return toLeadJSON(current);

  data.lastActivityAt = new Date();
  const kind = changes.some((line) => line.startsWith("Status:")) ? "status" : "update";

  try {
    await prisma.$transaction([
      prisma.lead.update({ where: { id }, data }),
      prisma.activity.create({
        data: { leadId: id, userId: actor.id, kind, body: changes.join("\n") },
      }),
    ]);
  } catch (error) {
    throw mapPrisma(error);
  }
  return reload(id);
}

export async function deleteLead(id: string): Promise<void> {
  const lead = await prisma.lead.findUnique({ where: { id }, select: { id: true } });
  if (!lead) throw new HttpError(404, "Lead not found");
  await prisma.lead.delete({ where: { id } });
}

export async function addActivity(
  actor: SessionUser,
  id: string,
  input: { kind: "outreach" | "note"; body: string; nextFollowUp?: string },
): Promise<LeadJSON> {
  const lead = await prisma.lead.findUnique({ where: { id } });
  if (!lead) throw new HttpError(404, "Lead not found");
  const now = new Date();
  const data: Prisma.LeadUpdateInput = { lastActivityAt: now };
  let body = input.body.trim();

  if (input.kind === "outreach") {
    const follow = input.nextFollowUp || suggestedFollowUp();
    data.nextFollowUp = dateOnlyToDate(follow);
    body = `${body}\nNext follow-up set to ${formatDateOnly(follow)}.`;
    if (lead.status === "TO_CONTACT") {
      data.status = "CONTACTED";
      if (!lead.contactedOn) data.contactedOn = noonUtc(karachiDate(now));
    }
  }

  await prisma.$transaction([
    prisma.lead.update({ where: { id }, data }),
    prisma.activity.create({
      data: { leadId: id, userId: actor.id, kind: input.kind, body },
    }),
  ]);
  return reload(id);
}

export async function quickAction(
  actor: SessionUser,
  id: string,
  action: "contacted" | "reply" | "snooze" | "no_response",
  note?: string,
): Promise<LeadJSON> {
  const lead = await prisma.lead.findUnique({ where: { id } });
  if (!lead) throw new HttpError(404, "Lead not found");
  const follow = suggestedFollowUp();
  const now = new Date();
  const data: Prisma.LeadUpdateInput = { lastActivityAt: now };
  let kind = "outreach";
  let body = "";

  if (action === "snooze") {
    data.nextFollowUp = dateOnlyToDate(follow);
    kind = "update";
    body = `Snoozed follow-up to ${formatDateOnly(follow)}.`;
  } else if (action === "no_response") {
    data.status = "NO_RESPONSE";
    data.nextFollowUp = null;
    kind = "status";
    body = "Marked as no response.";
  } else if (action === "contacted") {
    if (lead.status === "TO_CONTACT" || lead.status === "NO_RESPONSE") data.status = "CONTACTED";
    if (!lead.contactedOn) data.contactedOn = noonUtc(karachiDate(now));
    data.nextFollowUp = dateOnlyToDate(follow);
    body = `Marked contacted. Next follow-up set to ${formatDateOnly(follow)}.`;
  } else {
    if (!["IN_DISCUSSION", "PROPOSAL_SENT", "WON"].includes(lead.status)) data.status = "REPLIED";
    if (!lead.contactedOn) data.contactedOn = noonUtc(karachiDate(now));
    data.nextFollowUp = dateOnlyToDate(follow);
    const text = note?.trim() || "Client replied";
    body = `Logged a reply: ${text}. Next follow-up set to ${formatDateOnly(follow)}.`;
  }

  await prisma.$transaction([
    prisma.lead.update({ where: { id }, data }),
    prisma.activity.create({ data: { leadId: id, userId: actor.id, kind, body } }),
  ]);
  return reload(id);
}

export async function dashboardData(actor?: SessionUser): Promise<DashboardJSON> {
  const today = karachiDate();
  const weekStart = karachiWeekStart();
  const [leads, users, activities] = await Promise.all([
    prisma.lead.findMany({ include: { assignee: { select: { id: true, name: true } }, shares: { select: { userId: true } } } }),
    prisma.user.findMany({ where: { role: { in: ["ADMIN", "MEMBER"] } }, select: { id: true, name: true, role: true }, orderBy: { name: "asc" } }),
    prisma.activity.findMany({
      where: { createdAt: { gte: weekStart }, kind: { not: "import" } },
      orderBy: { createdAt: "desc" },
      include: { user: { select: { id: true, name: true } } },
    }),
  ]);

  const counts: Record<string, number> = {};
  for (const status of ALL_STATUSES) counts[STATUS_LABEL[status]] = 0;

  let overdue = 0;
  let dueToday = 0;
  let newToday = 0;
  let replies = 0;
  const followUps: DashboardJSON["followUps"] = [];

  const visible =
    !actor || actor.role === "ADMIN"
      ? leads
      : actor.duty === "OUTREACH"
        ? leads.filter((lead) => lead.assignee?.id === actor.id || lead.shares.some((share) => share.userId === actor.id))
        : [];

  for (const lead of visible) {
    counts[STATUS_LABEL[lead.status]] += 1;
    if (lead.status === "REPLIED") replies += 1;
    if (karachiDate(lead.dateAdded) === today) newToday += 1;
    const due = lead.nextFollowUp ? dateToISODate(lead.nextFollowUp) : null;
    const open = !TERMINAL.has(lead.status);
    if (due && open && due < today) overdue += 1;
    if (due && open && due === today) dueToday += 1;
    if (due && open && due <= today) {
      followUps.push({
        id: lead.id,
        clientName: lead.clientName,
        company: lead.company,
        location: lead.location,
        priority: PRIORITY_LABEL[lead.priority],
        status: STATUS_LABEL[lead.status],
        nextFollowUp: due,
        hasDirectContact: hasDirectContact(lead),
        assignee: lead.assignee?.name ?? null,
      });
    }
  }

  followUps.sort((a, b) => {
    if (a.nextFollowUp !== b.nextFollowUp) return a.nextFollowUp.localeCompare(b.nextFollowUp);
    return (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9);
  });

  const outreachQueue = buildOutreachQueue(visible, today);

  const byPerson = users
    .map((user) => {
      const mine = activities.filter((activity) => activity.userId === user.id);
      return {
        id: user.id,
        name: user.name,
        role: user.role,
        count: mine.length,
        latest: mine[0] ? { body: mine[0].body, at: mine[0].createdAt.toISOString() } : null,
      };
    })
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  return {
    today,
    greeting: greeting(),
    dateLabel: formatLongDate(),
    counts,
    overdue,
    dueToday,
    newToday,
    replies,
    followUps,
    byPerson,
    weekActivity: activities.length,
    outreachQueue,
  };
}

function toQueueLead(
  lead: {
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
    need: string;
    message: string;
    assignee: { name: string } | null;
  },
  reason: "to_contact" | "follow_up",
): OutreachQueueLeadJSON {
  const email = Boolean(lead.email.trim());
  const direct = Boolean(lead.phone.trim() || lead.whatsapp.trim());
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
    whatsappHref: whatsAppLink(lead.whatsapp || lead.phone, lead.message),
    emailHref: mailLink(lead.email),
    phoneHref: telLink(lead.phone),
    need: lead.need,
    message: lead.message,
    channel: email && direct ? "both" : email ? "email" : "direct",
    reason,
  };
}

function queueRank(lead: { priority: string; nextFollowUp: Date | null }, today: string) {
  const due = lead.nextFollowUp ? dateToISODate(lead.nextFollowUp) : null;
  const overdue = due && due < today ? 0 : due === today ? 1 : 2;
  return overdue * 10 + (PRIORITY_RANK[PRIORITY_LABEL[lead.priority] || lead.priority] ?? 9);
}

function buildOutreachQueue(
  leads: {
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
    need: string;
    message: string;
    assignee: { name: string } | null;
  }[],
  today: string,
): DashboardJSON["outreachQueue"] {
  const needing = leads.filter((lead) => {
    if (TERMINAL.has(lead.status)) return false;
    const due = lead.nextFollowUp ? dateToISODate(lead.nextFollowUp) : null;
    const followUpDue = Boolean(due && due <= today);
    return lead.status === "TO_CONTACT" || followUpDue;
  });
  const ranked = [...needing].sort((a, b) => queueRank(a, today) - queueRank(b, today) || a.clientName.localeCompare(b.clientName));
  const email = ranked
    .filter((lead) => lead.email.trim())
    .slice(0, 20)
    .map((lead) => toQueueLead(lead, lead.status === "TO_CONTACT" ? "to_contact" : "follow_up"));
  const directContact = ranked
    .filter((lead) => lead.phone.trim() || lead.whatsapp.trim())
    .slice(0, 20)
    .map((lead) => toQueueLead(lead, lead.status === "TO_CONTACT" ? "to_contact" : "follow_up"));
  const followUps = ranked
    .filter((lead) => {
      const due = lead.nextFollowUp ? dateToISODate(lead.nextFollowUp) : null;
      return Boolean(due && due <= today && hasDirectContact(lead));
    })
    .slice(0, 20)
    .map((lead) => toQueueLead(lead, "follow_up"));
  return { email, directContact, followUps };
}

export async function ingestLeads(items: IngestLeadInput[]) {
  const results: { postUrl: string; result: "created" | "skipped"; reason?: string; id?: string }[] = [];
  let created = 0;
  let skipped = 0;
  const seen = new Set<string>();

  for (const item of items) {
    const postUrl = normalizeUrl(item.postUrl);
    if (seen.has(postUrl)) {
      skipped += 1;
      results.push({ postUrl: item.postUrl, result: "skipped", reason: "Duplicate URL in this request" });
      continue;
    }
    seen.add(postUrl);
    const existing = await prisma.lead.findUnique({ where: { postUrl }, select: { id: true } });
    if (existing) {
      skipped += 1;
      results.push({ postUrl: item.postUrl, result: "skipped", reason: "Duplicate URL", id: existing.id });
      continue;
    }

    const owners = await prisma.user.findMany({
      where: { receivesNewLeads: true, role: { in: ["ADMIN", "MEMBER"] } },
      select: { id: true },
    });
    const lead = await prisma.lead.create({
      data: {
        clientName: item.clientName,
        assigneeId: owners[0]?.id,
        shares: owners.length ? { create: owners.map((owner) => ({ userId: owner.id })) } : undefined,
        company: item.company || "",
        location: item.location || "",
        platform: enumValue<Platform>(parsePlatform(item.platform), "platform"),
        category: enumValue<Category>(parseCategory(item.category), "category"),
        priority: enumValue<Priority>(parsePriority(item.priority || "Med"), "priority"),
        status: enumValue<LeadStatus>(parseStatus(item.status || "To contact"), "status"),
        budget: item.budget || "",
        need: item.need || "",
        email: item.email || "",
        phone: item.phone || "",
        whatsapp: item.whatsapp || "",
        linkedin: item.linkedin || "",
        website: item.website || "",
        otherSocials: item.otherSocials || "",
        message: item.message || "",
        notes: item.notes || "",
        postUrl,
        dateAdded: item.dateAdded ? noonUtc(item.dateAdded) : new Date(),
        nextFollowUp: item.nextFollowUp ? dateOnlyToDate(item.nextFollowUp) : null,
        contactedOn: item.contactedOn ? noonUtc(item.contactedOn) : null,
        lastActivityAt: new Date(),
        activities: { create: { kind: "import", body: "Added by the lead finder." } },
      },
      select: { id: true },
    });
    created += 1;
    results.push({ postUrl: item.postUrl, result: "created", id: lead.id });
  }

  return { created, skipped, results };
}

export async function exportLeads() {
  const leads = await prisma.lead.findMany({
    orderBy: { dateAdded: "desc" },
    include: {
      assignee: { select: { name: true, email: true } },
      activities: {
        orderBy: { createdAt: "desc" },
        take: 1,
        include: { user: { select: { name: true } } },
      },
    },
  });

  return {
    count: leads.length,
    leads: leads.map((lead) => {
      const last = lead.activities[0];
      return {
        id: lead.id,
        status: STATUS_LABEL[lead.status],
        priority: PRIORITY_LABEL[lead.priority],
        category: CATEGORY_LABEL[lead.category],
        platform: PLATFORM_LABEL[lead.platform],
        clientName: lead.clientName,
        company: lead.company,
        location: lead.location,
        need: lead.need,
        budget: lead.budget,
        postUrl: lead.postUrl,
        email: lead.email,
        phone: lead.phone,
        whatsapp: lead.whatsapp,
        linkedin: lead.linkedin,
        website: lead.website,
        otherSocials: lead.otherSocials,
        message: lead.message,
        notes: lead.notes,
        dateAdded: lead.dateAdded.toISOString(),
        contactedOn: lead.contactedOn ? dateToISODate(lead.contactedOn) : null,
        nextFollowUp: lead.nextFollowUp ? dateToISODate(lead.nextFollowUp) : null,
        lastActivityAt: lead.lastActivityAt?.toISOString() ?? null,
        assignee: lead.assignee ? { name: lead.assignee.name, email: lead.assignee.email } : null,
        hasDirectContact: hasDirectContact(lead),
        lastActivity: last
          ? {
              at: last.createdAt.toISOString(),
              kind: last.kind,
              body: last.body,
              by: last.user?.name ?? null,
            }
          : null,
      };
    }),
  };
}

export async function listPeople(): Promise<PersonJSON[]> {
  const users = await prisma.user.findMany({ orderBy: { createdAt: "asc" } });
  return users.map((user) => ({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    duty: user.duty,
    receivesNewLeads: user.receivesNewLeads,
    monthlySalary: user.monthlySalary,
    createdAt: user.createdAt.toISOString(),
  }));
}

export async function createMember(input: {
  name: string;
  email: string;
  password: string;
  role?: "ADMIN" | "MEMBER" | "CLIENT";
  duty?: "ALL" | "OUTREACH" | "DELIVERY";
  projectIds?: string[];
}): Promise<PersonJSON> {
  const email = input.email.trim().toLowerCase();
  const role = input.role || "MEMBER";
  const projectIds = [...new Set(input.projectIds || [])];
  if (role === "CLIENT" && projectIds.length === 0) {
    throw new HttpError(400, "Choose at least one project for this client");
  }
  if (projectIds.length) {
    const found = await prisma.project.count({ where: { id: { in: projectIds } } });
    if (found !== projectIds.length) throw new HttpError(400, "One of those projects does not exist");
  }
  const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (existing) throw new HttpError(409, "Someone already uses that email");
  const user = await prisma.user.create({
    data: {
      name: input.name.trim(),
      email,
      passwordHash: await hashPassword(input.password),
      role,
      duty: role === "ADMIN" ? "ALL" : role === "CLIENT" ? "ALL" : input.duty || "DELIVERY",
      receivesNewLeads: role === "MEMBER" && input.duty === "OUTREACH",
      access: projectIds.length ? { create: projectIds.map((projectId) => ({ projectId })) } : undefined,
    },
  });
  if (user.receivesNewLeads) await shareOpenLeads(user.id);
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    duty: user.duty,
    receivesNewLeads: user.receivesNewLeads,
    monthlySalary: user.monthlySalary,
    createdAt: user.createdAt.toISOString(),
  };
}

export async function updateMemberRole(
  actor: SessionUser,
  id: string,
  input: { role: "ADMIN" | "MEMBER"; duty: "ALL" | "OUTREACH" | "DELIVERY" },
) {
  const person = await prisma.user.findUnique({ where: { id } });
  if (!person || person.role === "CLIENT") throw new HttpError(400, "Change a team member, not a client login");
  if (person.role === "ADMIN" && input.role !== "ADMIN") {
    const admins = await prisma.user.count({ where: { role: "ADMIN" } });
    if (admins <= 1) throw new HttpError(400, "Keep at least one admin");
  }
  const duty = input.role === "ADMIN" ? "ALL" : input.duty;
  await prisma.user.update({
    where: { id },
    data: {
      role: input.role,
      duty,
      receivesNewLeads: duty === "OUTREACH" ? person.receivesNewLeads : false,
    },
  });
  if (actor.id === id && input.role !== "ADMIN") {
    return { selfChanged: true };
  }
  return { selfChanged: false };
}

async function shareOpenLeads(userId: string) {
  const owners = await prisma.user.findMany({ where: { receivesNewLeads: true }, select: { id: true } });
  const ids = owners.map((owner) => owner.id);
  const leads = await prisma.lead.findMany({
    where: {
      OR: [{ assigneeId: null }, { assigneeId: { in: ids } }, { shares: { some: { userId: { in: ids } } } }],
    },
    select: { id: true, assigneeId: true },
  });
  if (!leads.length) return;
  await prisma.leadShare.createMany({
    data: leads.map((lead) => ({ leadId: lead.id, userId })),
    skipDuplicates: true,
  });
  const blank = leads.filter((lead) => !lead.assigneeId).map((lead) => lead.id);
  if (blank.length) await prisma.lead.updateMany({ where: { id: { in: blank } }, data: { assigneeId: userId } });
}

export async function setMonthlySalary(id: string, monthlySalary: number) {
  const person = await prisma.user.findUnique({ where: { id } });
  if (!person || person.role === "CLIENT") throw new HttpError(400, "Set pay for a team member");
  await prisma.user.update({ where: { id }, data: { monthlySalary } });
}

export async function toggleNewLeads(userId: string) {
  const person = await prisma.user.findUnique({ where: { id: userId } });
  if (!person || person.role === "CLIENT") throw new HttpError(400, "Choose a team member");
  const next = !person.receivesNewLeads;
  if (next && person.role !== "ADMIN" && person.duty !== "OUTREACH") {
    throw new HttpError(400, "New leads go to a marketing manager");
  }
  await prisma.user.update({
    where: { id: userId },
    data: { receivesNewLeads: next },
  });
  if (next) await shareOpenLeads(userId);
  return { receivesNewLeads: next };
}

export async function deleteMember(actor: SessionUser, id: string): Promise<void> {
  if (actor.id === id) throw new HttpError(400, "You can't remove yourself");
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) throw new HttpError(404, "That person is not on the team");
  if (user.role === "ADMIN") {
    const admins = await prisma.user.count({ where: { role: "ADMIN" } });
    if (admins <= 1) throw new HttpError(400, "Keep at least one admin");
  }
  await prisma.user.delete({ where: { id } });
}

function cleanPostUrl(value: string | null | undefined): string | null {
  if (value == null) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!isHttpUrl(trimmed)) throw new HttpError(400, "Post URL must start with http:// or https://");
  return normalizeUrl(trimmed);
}

function mapPrisma(error: unknown): Error {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    return new HttpError(409, "A lead with this URL already exists");
  }
  return error instanceof Error ? error : new Error("Something went wrong");
}
