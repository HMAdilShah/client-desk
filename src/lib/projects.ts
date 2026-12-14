import { HttpError, type SessionUser } from "./auth";
import { prisma } from "./db";

import { isHttpUrl } from "./urls";

async function projectsFor(user: SessionUser) {
  const where = user.role === "ADMIN" ? {} : { access: { some: { userId: user.id } } };
  return prisma.project.findMany({
    where,
    orderBy: { updatedAt: "desc" },
    include: {
      access: { include: { user: { select: { id: true, name: true, email: true, role: true } } } },
      requests: {
        orderBy: { createdAt: "desc" },
        include: {
          author: { select: { id: true, name: true } },
          links: { orderBy: { id: "asc" } },
        },
      },
    },
  });
}

function toProject(project: Awaited<ReturnType<typeof projectsFor>>[number]) {
  return {
    id: project.id,
    name: project.name,
    clientLabel: project.clientLabel,
    summary: project.summary,
    status: project.status,
    createdAt: project.createdAt.toISOString(),
    clients: project.access.map((row) => ({
      id: row.user.id,
      name: row.user.name,
      email: row.user.email,
      role: row.user.role,
    })),
    requests: project.requests.map((request) => ({
      id: request.id,
      kind: request.kind,
      body: request.body,
      createdAt: request.createdAt.toISOString(),
      author: request.author.name,
      links: request.links.map((link) => ({ id: link.id, url: link.url, label: link.label })),
    })),
  };
}

export async function listProjects(user: SessionUser) {
  const rows = await projectsFor(user);
  return rows.map(toProject);
}

export async function createProject(input: { name: string; clientLabel?: string; summary?: string }) {
  const project = await prisma.project.create({
    data: {
      name: input.name.trim(),
      clientLabel: input.clientLabel?.trim() || "",
      summary: input.summary?.trim() || "",
    },
  });
  return project.id;
}

export async function grantProject(projectId: string, userId: string) {
  const [project, person] = await Promise.all([
    prisma.project.findUnique({ where: { id: projectId }, select: { id: true } }),
    prisma.user.findUnique({ where: { id: userId }, select: { id: true, role: true } }),
  ]);
  if (!project) throw new HttpError(404, "Project not found");
  if (!person) throw new HttpError(400, "Choose a person");
  await prisma.projectAccess.upsert({
    where: { projectId_userId: { projectId, userId } },
    create: { projectId, userId },
    update: {},
  });
}

async function assertProject(user: SessionUser, projectId: string) {
  const project = await prisma.project.findFirst({
    where: user.role === "ADMIN" ? { id: projectId } : { id: projectId, access: { some: { userId: user.id } } },
    select: { id: true },
  });
  if (!project) throw new HttpError(404, "Project not found");
}

export async function setProjectStatus(user: SessionUser, projectId: string, status: "ACTIVE" | "PAUSED" | "DONE") {
  if (user.role === "CLIENT") throw new HttpError(403, "Clients do not change project status");
  await assertProject(user, projectId);
  await prisma.project.update({ where: { id: projectId }, data: { status } });
}

export async function addRequest(
  user: SessionUser,
  input: { projectId: string; kind: "ISSUE" | "NEW_WORK"; body: string; links?: { url: string; label?: string }[] },
) {
  if (user.role !== "CLIENT") throw new HttpError(403, "Clients send project requests");
  const text = input.body.trim();
  if (!text) throw new HttpError(400, "Write what you need");
  await assertProject(user, input.projectId);
  const links = (input.links || [])
    .map((link) => ({ url: link.url.trim(), label: (link.label || "").trim().slice(0, 120) }))
    .filter((link) => link.url);
  for (const link of links) {
    if (!isHttpUrl(link.url)) throw new HttpError(400, "Each attachment must be an https link, such as Google Drive");
  }
  const request = await prisma.projectRequest.create({
    data: {
      projectId: input.projectId,
      authorId: user.id,
      kind: input.kind,
      body: text,
      links: { create: links },
    },
  });
  await prisma.project.update({ where: { id: input.projectId }, data: { updatedAt: new Date() } });
  return request.id;
}

