import { HttpError, type SessionUser } from "./auth";
import { prisma } from "./db";

const MAX_FILE_BYTES = Math.floor(2.5 * 1024 * 1024);

const fileSelect = { id: true, name: true, mimeType: true, size: true, createdAt: true };

function fileJson(file: { id: string; name: string; mimeType: string; size: number; createdAt: Date }) {
  return {
    id: file.id,
    name: file.name,
    mimeType: file.mimeType,
    size: file.size,
    createdAt: file.createdAt.toISOString(),
  };
}

async function projectsFor(user: SessionUser) {
  const where = user.role === "CLIENT" ? { access: { some: { userId: user.id } } } : {};
  return prisma.project.findMany({
    where,
    orderBy: { updatedAt: "desc" },
    include: {
      access: { include: { user: { select: { id: true, name: true, email: true } } } },
      requests: {
        orderBy: { createdAt: "desc" },
        include: {
          author: { select: { id: true, name: true } },
          files: { select: fileSelect, orderBy: { createdAt: "asc" } },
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
    clients: project.access.map((row) => ({ id: row.user.id, name: row.user.name, email: row.user.email })),
    requests: project.requests.map((request) => ({
      id: request.id,
      kind: request.kind,
      body: request.body,
      createdAt: request.createdAt.toISOString(),
      author: request.author.name,
      files: request.files.map(fileJson),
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
  if (!person || person.role !== "CLIENT") throw new HttpError(400, "Choose a client login");
  await prisma.projectAccess.upsert({
    where: { projectId_userId: { projectId, userId } },
    create: { projectId, userId },
    update: {},
  });
}

async function assertProject(user: SessionUser, projectId: string) {
  const project = await prisma.project.findFirst({
    where: user.role === "CLIENT" ? { id: projectId, access: { some: { userId: user.id } } } : { id: projectId },
    select: { id: true },
  });
  if (!project) throw new HttpError(404, "Project not found");
}

export async function addRequest(user: SessionUser, input: { projectId: string; kind: "ISSUE" | "NEW_WORK"; body: string }) {
  if (user.role !== "CLIENT") throw new HttpError(403, "Clients send project requests");
  const text = input.body.trim();
  if (!text) throw new HttpError(400, "Write what you need");
  await assertProject(user, input.projectId);
  const request = await prisma.projectRequest.create({
    data: { projectId: input.projectId, authorId: user.id, kind: input.kind, body: text },
  });
  await prisma.project.update({ where: { id: input.projectId }, data: { updatedAt: new Date() } });
  return request.id;
}

export async function addFile(
  user: SessionUser,
  requestId: string,
  input: { name: string; mimeType: string; audioBase64: string },
) {
  const request = await prisma.projectRequest.findUnique({
    where: { id: requestId },
    select: { id: true, projectId: true, authorId: true },
  });
  if (!request) throw new HttpError(404, "Request not found");
  if (user.role === "CLIENT" && request.authorId !== user.id) throw new HttpError(403, "That request is not yours");
  if (user.role === "CLIENT") await assertProject(user, request.projectId);

  const mime = input.mimeType.split(";")[0]?.trim().toLowerCase() || "";
  const ok = mime.startsWith("image/") || mime.startsWith("audio/") || mime.startsWith("video/") || mime === "application/pdf";
  if (!ok) throw new HttpError(400, "Attach an image, video, voice note, or PDF");
  const bytes = Buffer.from(input.audioBase64, "base64");
  if (bytes.length < 32) throw new HttpError(400, "That file is empty");
  if (bytes.length > MAX_FILE_BYTES) throw new HttpError(400, "Each file must be under 2.5 MB");
  const name = input.name.replace(/[/\\]/g, " ").trim().slice(0, 180) || "attachment";
  await prisma.projectFile.create({
    data: {
      requestId,
      name,
      mimeType: mime,
      size: bytes.length,
      data: new Uint8Array(bytes),
    },
  });
}

export async function readFile(user: SessionUser, fileId: string) {
  const file = await prisma.projectFile.findUnique({
    where: { id: fileId },
    include: { request: { select: { projectId: true } } },
  });
  if (!file) throw new HttpError(404, "File not found");
  if (user.role === "CLIENT") await assertProject(user, file.request.projectId);
  return { name: file.name, mime: file.mimeType, data: Buffer.from(file.data) };
}
