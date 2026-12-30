import { HttpError, type SessionUser } from "./auth";
import { prisma } from "./db";
import type { FounderWorkJSON } from "./types";

const WORK_ITEMS = [
  {
    key: "whatsapp-booking-kit",
    title: "Publish the WhatsApp booking Flutter kit",
    kind: "PACKAGE",
    detail:
      "A generic Flutter starter for a salon, clinic, or restaurant booking screen. It opens WhatsApp with the service, day, and name. No client name. Publish to GitHub only after you approve it.",
    prompt:
      "You are helping Adil, a software developer at Zephyr Solutions. Build a small public Flutter package named whatsapp_booking_kit. It must stay generic: no client or product names. Include a booking form with name, service, and preferred day, and a function that returns a wa.me link with that text. Add a short README that says who it is for: a developer building or fixing booking software for a startup or an existing business. Do not include secrets, API keys, or private data. Return the full file list and file contents, ready to publish on GitHub.",
  },
  {
    key: "zatca-qr-tool",
    title: "Publish the Saudi ZATCA QR helper page",
    kind: "TOOL",
    detail:
      "A small public page that explains a Saudi e-invoice QR helper and shows the fields a developer must collect. No client name. Publish only after you approve it.",
    prompt:
      "You are helping Adil, a software developer at Zephyr Solutions. Write a small static page for a generic Saudi ZATCA QR helper. Explain the seller name, VAT number, timestamp, invoice total, and VAT total fields. Do not invent a real tax submission. Do not name any client. Add a short note that this is a developer checklist, not a filed invoice. Return complete HTML, ready to publish on GitHub Pages.",
  },
  {
    key: "clinic-noshow-calculator",
    title: "Publish the clinic no-show calculator",
    kind: "TOOL",
    detail:
      "A free calculator: appointments per day, no-show rate, and average visit value. It shows lost revenue. Generic clinic wording only. Publish only after you approve it.",
    prompt:
      "You are helping Adil, a software developer. Build a single HTML page called clinic no-show calculator. Inputs: appointments per day, no-show percent, average visit value, working days per month. Outputs: missed visits and lost revenue per day and per month. Keep the copy generic. No clinic name. No tracking scripts. Return the full HTML, ready to publish.",
  },
] as const;

function toJSON(row: {
  id: string;
  key: string;
  title: string;
  detail: string;
  prompt: string;
  kind: string;
  status: string;
  resultUrl: string;
}): FounderWorkJSON {
  const status = row.status === "APPROVED" || row.status === "SKIPPED" || row.status === "READY" ? row.status : "NEEDS_APPROVAL";
  return { id: row.id, key: row.key, title: row.title, detail: row.detail, prompt: row.prompt, kind: row.kind, status, resultUrl: row.resultUrl };
}

export async function seedFounderWork(ownerId: string) {
  for (const item of WORK_ITEMS) {
    const existing = await prisma.founderWork.findUnique({ where: { ownerId_key: { ownerId, key: item.key } } });
    if (existing) {
      if (existing.title !== item.title || existing.detail !== item.detail || existing.prompt !== item.prompt) {
        await prisma.founderWork.update({
          where: { id: existing.id },
          data: { title: item.title, detail: item.detail, prompt: item.prompt, kind: item.kind },
        });
      }
      continue;
    }
    await prisma.founderWork.create({
      data: { ownerId, key: item.key, title: item.title, detail: item.detail, prompt: item.prompt, kind: item.kind, status: "NEEDS_APPROVAL" },
    });
  }
}

export async function listFounderWork(ownerId: string): Promise<FounderWorkJSON[]> {
  const rows = await prisma.founderWork.findMany({ where: { ownerId }, orderBy: { createdAt: "asc" } });
  return rows.map(toJSON);
}

export async function updateFounderWork(actor: SessionUser, id: string, status: string): Promise<FounderWorkJSON> {
  if (actor.role !== "ADMIN") throw new HttpError(403, "Only an admin can approve this work");
  if (status !== "APPROVED" && status !== "SKIPPED" && status !== "NEEDS_APPROVAL") {
    throw new HttpError(400, "Use APPROVED, SKIPPED, or NEEDS_APPROVAL");
  }
  const current = await prisma.founderWork.findFirst({ where: { id, ownerId: actor.id } });
  if (!current) throw new HttpError(404, "That work item is gone");
  const row = await prisma.founderWork.update({ where: { id }, data: { status } });
  return toJSON(row);
}

export type FounderWorkWrite = {
  key?: string;
  title?: string;
  detail?: string;
  prompt?: string;
  kind?: string;
  status?: string;
  resultUrl?: string;
};

export async function ingestFounderWork(ownerId: string, items: FounderWorkWrite[]): Promise<FounderWorkJSON[]> {
  const saved: FounderWorkJSON[] = [];
  for (const item of items) {
    const key = (item.key || "").trim().slice(0, 80);
    const title = (item.title || "").trim().slice(0, 240);
    if (!key) throw new HttpError(400, "Send a work key");
    if (!title) throw new HttpError(400, "Write the work title");
    const existing = await prisma.founderWork.findUnique({ where: { ownerId_key: { ownerId, key } } });
    if (!existing) {
      const row = await prisma.founderWork.create({
        data: {
          ownerId,
          key,
          title,
          detail: (item.detail || "").trim().slice(0, 4000),
          prompt: (item.prompt || "").trim().slice(0, 8000),
          kind: (item.kind || "PACKAGE").trim().slice(0, 40) || "PACKAGE",
          status: "NEEDS_APPROVAL",
        },
      });
      saved.push(toJSON(row));
      continue;
    }
    const nextStatus = (item.status || "").trim().toUpperCase();
    if (nextStatus === "APPROVED" || nextStatus === "SKIPPED") {
      throw new HttpError(400, "Adil approves or skips this on the dashboard. Do not mark it from ingest.");
    }
    const resultUrl = (item.resultUrl || "").trim().slice(0, 2000);
    if (resultUrl && existing.status !== "APPROVED" && existing.status !== "READY") {
      throw new HttpError(400, "Approve this work first. No publish URL is stored before that.");
    }
    const row = await prisma.founderWork.update({
      where: { id: existing.id },
      data: {
        title,
        detail: item.detail !== undefined ? item.detail.trim().slice(0, 4000) : existing.detail,
        prompt: item.prompt !== undefined ? item.prompt.trim().slice(0, 8000) : existing.prompt,
        kind: item.kind !== undefined ? item.kind.trim().slice(0, 40) || existing.kind : existing.kind,
        resultUrl: resultUrl || existing.resultUrl,
        status: resultUrl ? "READY" : existing.status,
      },
    });
    saved.push(toJSON(row));
  }
  return saved;
}

export function parseIngestWorkBody(body: unknown): FounderWorkWrite[] {
  const list = Array.isArray(body)
    ? body
    : body && typeof body === "object" && Array.isArray((body as { items?: unknown }).items)
      ? (body as { items: unknown[] }).items
      : body && typeof body === "object" && ("key" in (body as object) || "title" in (body as object))
        ? [body]
        : null;
  if (!list) throw new HttpError(400, "Send a work object or an array of them");
  if (list.length === 0) throw new HttpError(400, "Send at least one work item");
  if (list.length > 50) throw new HttpError(400, "Send at most 50 work items at a time");
  return list as FounderWorkWrite[];
}
