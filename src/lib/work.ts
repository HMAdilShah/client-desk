import { HttpError, type SessionUser } from "./auth";
import { dateOnlyToDate, dateToISODate, karachiDate } from "./dates";
import { prisma } from "./db";

export async function listWorkReports(actor: SessionUser, month?: string) {
  if (actor.role === "CLIENT") throw new HttpError(403, "Clients do not file studio reports");
  const value = month && /^\d{4}-\d{2}$/.test(month) ? month : karachiDate().slice(0, 7);
  const [year, mon] = value.split("-").map(Number);
  const next = mon === 12 ? `${year + 1}-01-01` : `${year}-${String(mon + 1).padStart(2, "0")}-01`;
  const rows = await prisma.workReport.findMany({
    where: {
      workDate: { gte: dateOnlyToDate(`${value}-01`), lt: dateOnlyToDate(next) },
      ...(actor.role === "ADMIN" ? {} : { userId: actor.id }),
    },
    orderBy: [{ workDate: "desc" }, { createdAt: "desc" }],
    include: {
      user: { select: { id: true, name: true, duty: true } },
      project: { select: { id: true, name: true } },
    },
  });
  return rows.map((row) => ({
    id: row.id,
    userId: row.user.id,
    name: row.user.name,
    duty: row.user.duty,
    projectId: row.project?.id ?? null,
    projectName: row.project?.name ?? "",
    workDate: dateToISODate(row.workDate),
    body: row.body,
    hasVoice: Boolean(row.voiceMime),
    updatedAt: row.updatedAt.toISOString(),
  }));
}

const VOICE_TYPES = new Set(["audio/webm", "audio/mp4", "audio/ogg", "audio/mpeg", "audio/wav", "audio/x-m4a"]);
const MAX_VOICE_BYTES = 4_000_000;

function readVoice(audioBase64?: string | null, mimeType?: string | null) {
  if (!audioBase64) return null;
  const mime = (mimeType || "").split(";")[0]?.trim().toLowerCase() || "";
  if (!VOICE_TYPES.has(mime)) throw new HttpError(400, "Record a voice note in the browser");
  const bytes = Buffer.from(audioBase64, "base64");
  if (bytes.length < 32) throw new HttpError(400, "The recording is empty");
  if (bytes.length > MAX_VOICE_BYTES) throw new HttpError(400, "Keep the note under about three minutes");
  return { mime, data: new Uint8Array(bytes) };
}

export async function saveWorkReport(
  actor: SessionUser,
  input: { projectId?: string | null; body?: string; workDate?: string; audioBase64?: string | null; mimeType?: string | null },
) {
  if (actor.role === "CLIENT") throw new HttpError(403, "Clients do not file studio reports");
  const body = (input.body || "").trim();
  const voice = readVoice(input.audioBase64, input.mimeType);
  if (!body && !voice) throw new HttpError(400, "Write the day or leave a voice note");
  if (body.length > 4000) throw new HttpError(400, "Keep the report under 4000 characters");
  const workDate = dateOnlyToDate(input.workDate && /^\d{4}-\d{2}-\d{2}$/.test(input.workDate) ? input.workDate : karachiDate());
  const projectId = input.projectId || null;
  if (actor.duty === "DELIVERY" && !projectId) throw new HttpError(400, "Choose the project this work belongs to");
  if (projectId) {
    const project = await prisma.project.findFirst({
      where: actor.role === "ADMIN" ? { id: projectId } : { id: projectId, access: { some: { userId: actor.id } } },
      select: { id: true },
    });
    if (!project) throw new HttpError(400, "That project is not assigned to you");
  }
  const existing = await prisma.workReport.findFirst({
    where: { userId: actor.id, projectId, workDate },
  });
  const voiceData = voice ? { voiceMime: voice.mime, voiceData: voice.data } : {};
  if (existing) {
    await prisma.workReport.update({ where: { id: existing.id }, data: { body: body || existing.body, ...voiceData } });
  } else {
    await prisma.workReport.create({ data: { userId: actor.id, projectId, workDate, body, ...voiceData } });
  }
  if (dateToISODate(workDate) === karachiDate()) {
    const day = await prisma.attendance.findUnique({
      where: { userId_workDate: { userId: actor.id, workDate } },
    });
    if (day?.checkInAt && !day.checkOutAt) {
      await prisma.attendance.update({ where: { id: day.id }, data: { checkOutAt: new Date() } });
    }
  }
  return listWorkReports(actor);
}

export async function workVoice(actor: SessionUser, id: string) {
  const row = await prisma.workReport.findUnique({
    where: { id },
    select: { userId: true, voiceMime: true, voiceData: true },
  });
  if (!row?.voiceData || !row.voiceMime) throw new HttpError(404, "No voice note on this report");
  if (actor.role !== "ADMIN" && row.userId !== actor.id) throw new HttpError(403, "You can play your own note");
  return { mime: row.voiceMime, data: Buffer.from(row.voiceData) };
}

export async function listWorkOrders(actor: SessionUser) {
  if (actor.role !== "ADMIN") return [];
  const rows = await prisma.workOrder.findMany({ orderBy: { createdAt: "desc" }, take: 30 });
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    detail: row.detail,
    assigneeName: row.assigneeName,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function decideWorkOrder(actor: SessionUser, id: string, status: "APPROVED" | "DECLINED") {
  if (actor.role !== "ADMIN") throw new HttpError(403, "Only the CEO approves work");
  const row = await prisma.workOrder.findUnique({ where: { id } });
  if (!row) throw new HttpError(404, "That proposal is gone");
  await prisma.workOrder.update({ where: { id }, data: { status, decidedAt: new Date() } });
  return listWorkOrders(actor);
}
