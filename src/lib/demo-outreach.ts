import type { TodoStatus } from "@prisma/client";
import { HttpError, type SessionUser } from "./auth";
import { dateOnlyToDate, dateToISODate, karachiDate, suggestedFollowUp } from "./dates";
import { prisma } from "./db";
import { READY_OUTREACH, TODAY_DEMO_OUTREACH, type DemoOutreachSeed } from "./demo-outreach-seed";
import { TODO_STATUS_LABEL } from "./founder-meta";
import type { DemoOutreachJSON, TodoStatusKey } from "./types";
import { outreachWindow } from "./outreach-time";
import { looksLikeOldPartnership, partnershipMessage, partnershipSubject } from "./partnership-message";
import { isHttpUrl, mailLink, normalizeDemoUrl, telLink, whatsAppLink } from "./urls";

export type DemoOutreachWrite = {
  businessName?: string;
  businessArea?: string;
  category?: string;
  demoUrl?: string;
  contactPhone?: string;
  contactEmail?: string;
  outreachMessage?: string;
  followUpMessage?: string;
  status?: string;
  followUpAction?: string;
  contactStatus?: string;
  demoApproval?: string;
};

const DEMO_APPROVALS = ["NONE", "NEEDS_APPROVAL", "APPROVED", "SKIPPED"] as const;
type DemoApproval = (typeof DEMO_APPROVALS)[number];

function parseDemoApproval(value: string | undefined, fallback: DemoApproval = "NONE"): DemoApproval {
  const raw = (value || fallback).trim().toUpperCase();
  if ((DEMO_APPROVALS as readonly string[]).includes(raw)) return raw as DemoApproval;
  throw new HttpError(400, "Unknown demo approval");
}

function parseOutreachStatus(value: string | undefined, fallback: TodoStatusKey = "PENDING"): TodoStatusKey {
  const raw = (value || fallback).trim().toUpperCase().replace(/\s+/g, "_");
  if (raw === "REACHED" || raw === "DONE") return "DONE";
  if (raw === "PENDING" || raw === "IN_PROGRESS") return raw;
  throw new HttpError(400, "Unknown outreach status");
}

function toOutreachJSON(row: {
  id: string;
  businessName: string;
  businessArea: string;
  category: string;
  demoUrl: string | null;
  contactPhone: string;
  contactEmail: string;
  outreachSubject: string;
  outreachMessage: string;
  followUpMessage: string;
  followUpCount: number;
  nextFollowUp: Date | null;
  followUpClosed: boolean;
  contactStatus: string;
  demoApproval: string;
  bestTimeLabel: string;
  bestTimeStart: string;
  bestTimeEnd: string;
  status: TodoStatus;
  completedAt: Date | null;
  todoId: string | null;
  createdAt: Date;
  updatedAt: Date;
}): DemoOutreachJSON {
  const contactStatus = row.contactStatus === "NOT_FOUND" || row.contactStatus === "FOUND" ? row.contactStatus : "";
  const contactNotFound = contactStatus === "NOT_FOUND" || (!row.contactPhone.trim() && !row.contactEmail.trim());
  const storedApproval = parseDemoApproval(row.demoApproval || "NONE");
  const demoApproval = row.demoUrl && storedApproval === "NONE" ? "APPROVED" : storedApproval;
  const window = outreachWindow(row.businessArea, row.category);
  return {
    id: row.id,
    businessName: row.businessName,
    businessArea: row.businessArea,
    category: row.category,
    demoUrl: row.demoUrl || "",
    contactPhone: row.contactPhone,
    contactEmail: row.contactEmail,
    outreachSubject: row.outreachSubject || partnershipSubject(row.businessName),
    outreachMessage: row.outreachMessage,
    followUpMessage: row.followUpMessage,
    followUpCount: row.followUpCount,
    nextFollowUp: row.nextFollowUp ? dateToISODate(row.nextFollowUp) : null,
    followUpClosed: row.followUpClosed,
    contactStatus,
    contactNotFound,
    demoApproval,
    bestTimeLabel: row.bestTimeLabel || window.label,
    bestTimeStart: row.bestTimeStart || window.start,
    bestTimeEnd: row.bestTimeEnd || window.end,
    status: row.status,
    statusLabel: row.status === "DONE" ? "Reached" : TODO_STATUS_LABEL[row.status],
    completedAt: row.completedAt?.toISOString() ?? null,
    todoId: row.todoId,
    whatsappHref: whatsAppLink(row.contactPhone, `Subject: ${row.outreachSubject || partnershipSubject(row.businessName)}\n\n${row.outreachMessage}`),
    emailHref: mailLink(row.contactEmail, row.outreachSubject || partnershipSubject(row.businessName), row.outreachMessage),
    phoneHref: telLink(row.contactPhone),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function cleanWrite(input: DemoOutreachWrite, requireAll: boolean) {
  const businessName = (input.businessName || "").trim();
  const demoUrl = normalizeDemoUrl(input.demoUrl || "");
  if (requireAll && !businessName) throw new HttpError(400, "Write the business name");
  if (demoUrl && !isHttpUrl(demoUrl)) throw new HttpError(400, "Use an http or https demo URL");
  if (businessName.length > 200) throw new HttpError(400, "Keep the business name under 200 characters");
  const outreachMessage = (input.outreachMessage || "").trim();
  if (outreachMessage.length > 4000) throw new HttpError(400, "Keep the outreach message under 4000 characters");
  return {
    businessName,
    businessArea: (input.businessArea || "").trim().slice(0, 200),
    category: (input.category || "").trim().slice(0, 80),
    demoUrl,
    contactPhone: (input.contactPhone || "").trim().slice(0, 80),
    contactEmail: (input.contactEmail || "").trim().slice(0, 200),
    outreachMessage,
    followUpMessage: (input.followUpMessage || "").trim().slice(0, 4000),
    demoApproval: input.demoApproval,
  };
}

function defaultFollowUpMessage(businessName: string) {
  return `Assalamu Alaikum ${businessName} team, this is Adil from Zephyr Solutions. I am following up on my earlier message. If a short call is useful, I am available.`;
}

function fallbackOutreachMessage(row: { businessName: string; businessArea: string; category: string; demoUrl: string | null }) {
  if (row.demoUrl) {
    return `Hello ${row.businessName} team, this is Adil from Zephyr Solutions. I made a starter page for ${row.businessName}${row.businessArea ? ` in ${row.businessArea}` : ""}:\n${row.demoUrl}\n\nI can customize it with your photos, services, and WhatsApp enquiries. Would you like me to adjust it?`;
  }
  if (/app|play store|rescue/i.test(row.category)) {
    return `Hello ${row.businessName} team, this is Adil from Zephyr Solutions. I looked at your public listing for this food or booking app. I can send a short note of two fixes. I will not make a demo or video unless you want one. Would that be useful?`;
  }
  return partnershipMessage(row.businessName, row.businessArea);
}

const KNOWN_CONTACTS = [...TODAY_DEMO_OUTREACH, ...READY_OUTREACH];

async function founderOwnerId() {
  const admin = await prisma.user.findFirst({
    where: { role: "ADMIN" },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  if (!admin) throw new HttpError(500, "No admin is set up yet");
  return admin.id;
}

async function ensureLinkedTodo(ownerId: string, outreach: { id: string; businessName: string; businessArea: string; category?: string; demoUrl: string | null; todoId: string | null; bestTimeStart?: string }) {
  if (outreach.todoId) {
    const existing = await prisma.founderTodo.findUnique({ where: { id: outreach.todoId }, select: { id: true } });
    if (existing) return existing.id;
  }
  const today = dateOnlyToDate(karachiDate());
  const window = outreachWindow(outreach.businessArea, outreach.category || "");
  const todo = await prisma.founderTodo.create({
    data: {
      ownerId,
      title: `Reach ${outreach.businessName}`,
      detail: [outreach.businessArea, outreach.demoUrl].filter(Boolean).join(" · "),
      category: "OUTREACH",
      priority: "HIGH",
      status: "PENDING",
      dueDate: today,
      dueTime: outreach.bestTimeStart || window.start,
    },
  });
  await prisma.demoOutreach.update({ where: { id: outreach.id }, data: { todoId: todo.id } });
  return todo.id;
}

async function insertOutreach(ownerId: string, input: DemoOutreachSeed | ReturnType<typeof cleanWrite>, skipIfPresent: boolean) {
  const demoUrl = normalizeDemoUrl(input.demoUrl || "") || null;
  const named = await prisma.demoOutreach.findFirst({
    where: { ownerId, businessName: input.businessName.trim() },
  });
  if (named && skipIfPresent) return { created: false, row: named };
  if (demoUrl) {
    const existing = await prisma.demoOutreach.findUnique({ where: { demoUrl } });
    if (existing) {
      if (skipIfPresent) return { created: false, row: existing };
      throw new HttpError(400, "That demo URL is already on the list");
    }
  }
  const window = outreachWindow((input.businessArea || "").trim(), (input.category || "").trim());
  const row = await prisma.demoOutreach.create({
    data: {
      ownerId,
      businessName: input.businessName.trim(),
      businessArea: (input.businessArea || "").trim(),
      category: (input.category || "").trim(),
      demoUrl,
      contactPhone: (input.contactPhone || "").trim(),
      contactEmail: (input.contactEmail || "").trim(),
      outreachSubject: partnershipSubject(input.businessName.trim()),
      outreachMessage:
        (input.outreachMessage || "").trim() ||
        fallbackOutreachMessage({
          businessName: input.businessName.trim(),
          businessArea: (input.businessArea || "").trim(),
          category: (input.category || "").trim(),
          demoUrl,
        }),
      followUpMessage: ("followUpMessage" in input ? input.followUpMessage : "") || defaultFollowUpMessage(input.businessName.trim()),
      demoApproval: demoUrl ? "APPROVED" : parseDemoApproval(("demoApproval" in input ? input.demoApproval : undefined) || "NONE"),
      bestTimeLabel: window.label,
      bestTimeStart: window.start,
      bestTimeEnd: window.end,
      status: "PENDING",
    },
  });
  await ensureLinkedTodo(ownerId, row);
  const fresh = await prisma.demoOutreach.findUniqueOrThrow({ where: { id: row.id } });
  return { created: true, row: fresh };
}

export async function backfillDemoOutreach(ownerId: string) {
  const rows = await prisma.demoOutreach.findMany({ where: { ownerId } });
  for (const row of rows) {
    const known = KNOWN_CONTACTS.find((item) => item.businessName.toLowerCase() === row.businessName.toLowerCase() || row.businessName.toLowerCase().includes(item.businessName.toLowerCase()));
    const window = outreachWindow(row.businessArea, row.category);
    const data: {
      contactPhone?: string;
      contactEmail?: string;
      outreachSubject?: string;
      outreachMessage?: string;
      followUpMessage?: string;
      bestTimeLabel?: string;
      bestTimeStart?: string;
      bestTimeEnd?: string;
      demoApproval?: string;
    } = {};
    if (!row.contactPhone.trim() && known?.contactPhone) data.contactPhone = known.contactPhone;
    if (!row.contactEmail.trim() && known?.contactEmail) data.contactEmail = known.contactEmail;
    const partnershipRow = !row.demoUrl && !/app|play store|rescue|food app/i.test(`${row.category} ${row.businessName}`);
    if (!row.outreachMessage.trim() || (partnershipRow && looksLikeOldPartnership(row.outreachMessage))) {
      data.outreachMessage = partnershipRow ? partnershipMessage(row.businessName, row.businessArea) : known?.outreachMessage || fallbackOutreachMessage(row);
    }
    if (!row.outreachSubject.trim() || partnershipRow) data.outreachSubject = partnershipSubject(row.businessName);
    if (/Dailymealz/i.test(row.outreachMessage) && known?.outreachMessage) data.outreachMessage = known.outreachMessage;
    if (!row.followUpMessage.trim()) data.followUpMessage = defaultFollowUpMessage(row.businessName);
    if (!row.bestTimeLabel || !row.bestTimeStart || !row.bestTimeEnd) {
      data.bestTimeLabel = window.label;
      data.bestTimeStart = window.start;
      data.bestTimeEnd = window.end;
    }
    if (!row.demoUrl && (row.demoApproval || "NONE") === "NONE" && /app|play store|rescue|food app/i.test(`${row.category} ${row.businessName}`)) {
      data.demoApproval = "NEEDS_APPROVAL";
    }
    if (Object.keys(data).length > 0) {
      await prisma.demoOutreach.update({ where: { id: row.id }, data });
    }
    if (row.todoId) {
      await prisma.founderTodo.updateMany({
        where: { id: row.todoId, status: { not: "DONE" } },
        data: {
          dueTime: data.bestTimeStart || row.bestTimeStart || window.start,
          detail: [
            row.businessArea,
            data.contactEmail || row.contactEmail || data.contactPhone || row.contactPhone || "Contact not found",
            (data.bestTimeLabel || row.bestTimeLabel || window.label),
          ].filter(Boolean).join(" · "),
        },
      });
    }
  }
}

export async function seedTodayDemoOutreach(ownerId: string) {
  for (const item of [...TODAY_DEMO_OUTREACH, ...READY_OUTREACH]) {
    await insertOutreach(ownerId, item, true);
  }
  await backfillDemoOutreach(ownerId);
}

export async function listDemoOutreach(ownerId: string): Promise<DemoOutreachJSON[]> {
  const rows = await prisma.demoOutreach.findMany({
    where: { ownerId },
    orderBy: [{ status: "asc" }, { createdAt: "asc" }],
  });
  return rows.map(toOutreachJSON);
}

export async function createDemoOutreach(actor: SessionUser, input: DemoOutreachWrite): Promise<DemoOutreachJSON> {
  const data = cleanWrite(input, true);
  const { row } = await insertOutreach(actor.id, data, false);
  return toOutreachJSON(row);
}

export async function ingestDemoOutreach(items: DemoOutreachWrite[]) {
  const ownerId = await founderOwnerId();
  const results: { demoUrl: string; result: "created" | "skipped"; id: string; reason?: string }[] = [];
  let created = 0;
  let skipped = 0;
  for (const item of items) {
    const data = cleanWrite(item, true);
    if (data.demoUrl) throw new HttpError(400, "Approve the demo first. Push the business without a demo URL.");
    if ((data.demoApproval || "").toUpperCase() === "APPROVED") {
      throw new HttpError(400, "Adil approves a demo on the dashboard. Do not mark it approved from ingest.");
    }
    const outcome = await insertOutreach(ownerId, data, true);
    if (outcome.created) {
      created += 1;
      results.push({ demoUrl: outcome.row.demoUrl || "", result: "created", id: outcome.row.id });
    } else {
      skipped += 1;
      results.push({ demoUrl: outcome.row.demoUrl || "", result: "skipped", reason: "Already on the outreach list", id: outcome.row.id });
    }
  }
  return { created, skipped, results };
}

export async function updateDemoOutreach(actor: SessionUser, id: string, input: DemoOutreachWrite): Promise<DemoOutreachJSON> {
  const current = await prisma.demoOutreach.findFirst({ where: { id, ownerId: actor.id } });
  if (!current) throw new HttpError(404, "That demo outreach item is gone");
  const data: {
    businessName?: string;
    businessArea?: string;
    category?: string;
    demoUrl?: string | null;
    contactPhone?: string;
    contactEmail?: string;
    outreachMessage?: string;
    followUpMessage?: string;
    followUpCount?: number;
    nextFollowUp?: Date | null;
    followUpClosed?: boolean;
    contactStatus?: string;
    demoApproval?: string;
    status?: TodoStatus;
    completedAt?: Date | null;
  } = {};
  if (input.businessName !== undefined || input.demoUrl !== undefined || input.outreachMessage !== undefined) {
    const cleaned = cleanWrite(
      {
        businessName: input.businessName ?? current.businessName,
        businessArea: input.businessArea ?? current.businessArea,
        category: input.category ?? current.category,
        demoUrl: input.demoUrl ?? current.demoUrl ?? "",
        contactPhone: input.contactPhone ?? current.contactPhone,
        contactEmail: input.contactEmail ?? current.contactEmail,
        outreachMessage: input.outreachMessage ?? current.outreachMessage,
        followUpMessage: input.followUpMessage ?? current.followUpMessage,
      },
      true,
    );
    const nextUrl = cleaned.demoUrl || null;
    if (nextUrl && nextUrl !== current.demoUrl) {
      const clash = await prisma.demoOutreach.findUnique({ where: { demoUrl: nextUrl }, select: { id: true } });
      if (clash) throw new HttpError(400, "That demo URL is already on the list");
    }
    Object.assign(data, { ...cleaned, demoUrl: nextUrl });
  } else {
    if (input.businessArea !== undefined) data.businessArea = input.businessArea.trim().slice(0, 200);
    if (input.category !== undefined) data.category = input.category.trim().slice(0, 80);
    if (input.contactPhone !== undefined) data.contactPhone = input.contactPhone.trim().slice(0, 80);
    if (input.contactEmail !== undefined) data.contactEmail = input.contactEmail.trim().slice(0, 200);
    if (input.followUpMessage !== undefined) data.followUpMessage = input.followUpMessage.trim().slice(0, 4000);
  }
  if (input.contactStatus !== undefined) {
    data.contactStatus = input.contactStatus === "NOT_FOUND" ? "NOT_FOUND" : "FOUND";
  }
  if (input.demoApproval !== undefined) {
    data.demoApproval = parseDemoApproval(input.demoApproval);
  }
  const storedApproval = current.demoUrl && (current.demoApproval || "NONE") === "NONE" ? "APPROVED" : current.demoApproval || "NONE";
  const nextApproval = data.demoApproval || storedApproval;
  const nextUrl = data.demoUrl !== undefined ? data.demoUrl : current.demoUrl;
  const addingUrl = Boolean(nextUrl) && nextUrl !== current.demoUrl;
  if (addingUrl && nextApproval !== "APPROVED") {
    throw new HttpError(400, "Approve the demo first. No demo is added before that.");
  }
  if (input.status !== undefined) {
    data.status = parseOutreachStatus(input.status);
    data.completedAt = data.status === "DONE" ? current.completedAt ?? new Date() : null;
    if (data.status === "DONE") {
      data.nextFollowUp = current.nextFollowUp ?? dateOnlyToDate(suggestedFollowUp());
      data.followUpClosed = false;
      if (!current.followUpMessage) data.followUpMessage = defaultFollowUpMessage(current.businessName);
    } else {
      data.nextFollowUp = null;
      data.followUpClosed = false;
    }
  }
  if (input.followUpAction === "sent") {
    data.followUpCount = current.followUpCount + 1;
    data.nextFollowUp = dateOnlyToDate(suggestedFollowUp());
    data.followUpClosed = false;
  }
  if (input.followUpAction === "close") {
    data.followUpClosed = true;
    data.nextFollowUp = null;
  }
  const row = await prisma.demoOutreach.update({ where: { id }, data });
  if (row.todoId && input.status !== undefined) {
    await prisma.founderTodo.update({
      where: { id: row.todoId },
      data: {
        status: row.status,
        completedAt: row.completedAt,
      },
    });
  }
  return toOutreachJSON(row);
}

export async function deleteDemoOutreach(actor: SessionUser, id: string): Promise<void> {
  const current = await prisma.demoOutreach.findFirst({ where: { id, ownerId: actor.id } });
  if (!current) throw new HttpError(404, "That demo outreach item is gone");
  await prisma.demoOutreach.delete({ where: { id } });
  if (current.todoId) {
    await prisma.founderTodo.deleteMany({ where: { id: current.todoId, ownerId: actor.id } });
  }
}

export async function syncOutreachFromTodo(todoId: string, status: TodoStatus, completedAt: Date | null) {
  const linked = await prisma.demoOutreach.findUnique({ where: { todoId } });
  if (!linked) return;
  await prisma.demoOutreach.update({
    where: { id: linked.id },
    data: {
      status,
      completedAt,
      nextFollowUp: status === "DONE" ? linked.nextFollowUp ?? dateOnlyToDate(suggestedFollowUp()) : null,
      followUpClosed: status === "DONE" ? linked.followUpClosed : false,
      followUpMessage: linked.followUpMessage || defaultFollowUpMessage(linked.businessName),
    },
  });
}

export function parseIngestOutreachBody(body: unknown): DemoOutreachWrite[] {
  const list = Array.isArray(body)
    ? body
    : body && typeof body === "object" && Array.isArray((body as { items?: unknown }).items)
      ? (body as { items: unknown[] }).items
      : body && typeof body === "object" && ("demoUrl" in (body as object) || "businessName" in (body as object))
        ? [body]
        : null;
  if (!list) throw new HttpError(400, "Send an outreach object or an array of them");
  if (list.length === 0) throw new HttpError(400, "Send at least one demo outreach item");
  if (list.length > 200) throw new HttpError(400, "Send at most 200 demo outreach items at a time");
  return list as DemoOutreachWrite[];
}
