import { HttpError, type SessionUser } from "./auth";
import { addDays, dateOnlyToDate, dateToISODate, karachiDate } from "./dates";
import { prisma } from "./db";

export async function listWorkReports(actor: SessionUser) {
  if (actor.role === "CLIENT") throw new HttpError(403, "Clients do not file studio reports");
  const from = dateOnlyToDate(addDays(karachiDate(), -30));
  const rows = await prisma.workReport.findMany({
    where: {
      workDate: { gte: from },
      ...(actor.role === "ADMIN" ? {} : { userId: actor.id }),
    },
    orderBy: [{ workDate: "desc" }, { createdAt: "desc" }],
    include: {
      user: { select: { id: true, name: true } },
      project: { select: { id: true, name: true } },
    },
  });
  return rows.map((row) => ({
    id: row.id,
    userId: row.user.id,
    name: row.user.name,
    projectId: row.project?.id ?? null,
    projectName: row.project?.name ?? "",
    workDate: dateToISODate(row.workDate),
    body: row.body,
    updatedAt: row.updatedAt.toISOString(),
  }));
}

export async function saveWorkReport(
  actor: SessionUser,
  input: { projectId?: string | null; body: string; workDate?: string },
) {
  if (actor.role === "CLIENT") throw new HttpError(403, "Clients do not file studio reports");
  const body = input.body.trim();
  if (!body) throw new HttpError(400, "Write what you did today");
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
  if (existing) {
    await prisma.workReport.update({ where: { id: existing.id }, data: { body } });
  } else {
    await prisma.workReport.create({ data: { userId: actor.id, projectId, workDate, body } });
  }
  return listWorkReports(actor);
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
