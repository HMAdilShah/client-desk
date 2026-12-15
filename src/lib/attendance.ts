import { HttpError, type SessionUser } from "./auth";
import { addDays, dateOnlyToDate, dateToISODate, karachiDate } from "./dates";
import { prisma } from "./db";

const MAX_VOICE_BYTES = 4_000_000;
const VOICE_TYPES = new Set(["audio/webm", "audio/mp4", "audio/ogg", "audio/mpeg", "audio/wav", "audio/x-m4a"]);

export type AttendanceJSON = {
  id: string | null;
  userId: string;
  name: string;
  role: "ADMIN" | "MEMBER" | "CLIENT";
  workDate: string;
  checkInAt: string | null;
  checkOutAt: string | null;
  hasVoice: boolean;
  activities: { at: string; kind: string; body: string }[];
};

type Row = {
  id: string;
  userId: string;
  workDate: Date;
  checkInAt: Date | null;
  checkOutAt: Date | null;
  voiceMime: string;
  user: { id: string; name: string; role: "ADMIN" | "MEMBER" | "CLIENT" };
};

function toJson(row: Row): AttendanceJSON {
  return {
    id: row.id,
    userId: row.userId,
    name: row.user.name,
    role: row.user.role,
    workDate: dateToISODate(row.workDate),
    checkInAt: row.checkInAt?.toISOString() ?? null,
    checkOutAt: row.checkOutAt?.toISOString() ?? null,
    hasVoice: Boolean(row.voiceMime),
    activities: [],
  };
}

const includeUser = { user: { select: { id: true, name: true, role: true } } } as const;

export async function attendanceBoard(actor: SessionUser) {
  const today = karachiDate();
  const from = addDays(today, -13);
  const admin = actor.role === "ADMIN";
  const userWhere = admin ? { role: { in: ["ADMIN", "MEMBER"] as ("ADMIN" | "MEMBER")[] } } : { id: actor.id };
  const [users, rows, activities] = await Promise.all([
    prisma.user.findMany({
      where: userWhere,
      orderBy: { name: "asc" },
      select: { id: true, name: true, role: true },
    }),
    prisma.attendance.findMany({
      where: { workDate: { gte: dateOnlyToDate(from) }, ...(admin ? {} : { userId: actor.id }) },
      include: includeUser,
      orderBy: [{ workDate: "desc" }, { checkInAt: "asc" }],
    }),
    admin
      ? prisma.activity.findMany({
          where: { createdAt: { gte: dateOnlyToDate(from) }, kind: { not: "import" } },
          orderBy: { createdAt: "asc" },
          select: { userId: true, kind: true, body: true, createdAt: true },
        })
      : Promise.resolve([]),
  ]);

  const todayRows = new Map(
    rows.filter((row) => dateToISODate(row.workDate) === today).map((row) => [row.userId, row]),
  );
  const team: AttendanceJSON[] = users.map((user) => {
    const row = todayRows.get(user.id);
    if (row) return toJson(row);
    return {
      id: null,
      userId: user.id,
      name: user.name,
      role: user.role,
      workDate: today,
      checkInAt: null,
      checkOutAt: null,
      hasVoice: false,
      activities: [],
    };
  });

  const byPersonDay = new Map<string, AttendanceJSON["activities"]>();
  for (const activity of activities) {
    if (!activity.userId) continue;
    const key = `${activity.userId}:${karachiDate(activity.createdAt)}`;
    const list = byPersonDay.get(key) || [];
    list.push({ at: activity.createdAt.toISOString(), kind: activity.kind, body: activity.body });
    byPersonDay.set(key, list);
  }
  for (const person of team) {
    person.activities = byPersonDay.get(`${person.userId}:${person.workDate}`) || [];
  }
  const history = rows.map((row) => {
    const json = toJson(row);
    json.activities = byPersonDay.get(`${row.userId}:${dateToISODate(row.workDate)}`) || [];
    return json;
  });

  return {
    today,
    mine: team.find((person) => person.userId === actor.id) ?? null,
    team,
    history,
    pay: await monthPay(actor, today.slice(0, 7)),
  };
}

function isSunday(iso: string) {
  return new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Karachi", weekday: "short" }).format(new Date(`${iso}T12:00:00+05:00`)) === "Sun";
}

function monthDates(month: string) {
  const [year, mon] = month.split("-").map(Number);
  const last = new Date(Date.UTC(year, mon, 0)).getUTCDate();
  const dates: string[] = [];
  for (let day = 1; day <= last; day += 1) dates.push(`${month}-${String(day).padStart(2, "0")}`);
  return dates;
}

async function monthPay(actor: SessionUser, month: string) {
  const dates = monthDates(month);
  const workingDays = dates.filter((day) => !isSunday(day)).length;
  const capacityMinutes = workingDays * 9 * 60;
  const people = await prisma.user.findMany({
    where: actor.role === "ADMIN" ? { role: { in: ["ADMIN", "MEMBER"] } } : { id: actor.id },
    orderBy: { name: "asc" },
    select: { id: true, name: true, monthlySalary: true },
  });
  const rows = await prisma.attendance.findMany({
    where: {
      userId: { in: people.map((person) => person.id) },
      workDate: { gte: dateOnlyToDate(dates[0]), lte: dateOnlyToDate(dates[dates.length - 1]) },
    },
    select: { userId: true, workDate: true, checkInAt: true, checkOutAt: true },
  });
  return people.map((person) => {
    let paidMinutes = 0;
    for (const row of rows) {
      if (row.userId !== person.id || !row.checkInAt || !row.checkOutAt) continue;
      const day = dateToISODate(row.workDate);
      if (isSunday(day)) continue;
      const minutes = Math.max(0, Math.round((row.checkOutAt.getTime() - row.checkInAt.getTime()) / 60000));
      paidMinutes += Math.min(9 * 60, minutes);
    }
    const earned = capacityMinutes ? Math.round((person.monthlySalary * paidMinutes) / capacityMinutes) : 0;
    return {
      userId: person.id,
      name: person.name,
      monthlySalary: person.monthlySalary,
      workingDays,
      paidHours: Math.round((paidMinutes / 60) * 10) / 10,
      earned,
    };
  });
}

export async function checkIn(actor: SessionUser) {
  const today = karachiDate();
  const workDate = dateOnlyToDate(today);
  const existing = await prisma.attendance.findUnique({
    where: { userId_workDate: { userId: actor.id, workDate } },
  });
  if (existing?.checkInAt) throw new HttpError(400, "You already checked in today");
  await prisma.attendance.upsert({
    where: { userId_workDate: { userId: actor.id, workDate } },
    create: { userId: actor.id, workDate, checkInAt: new Date() },
    update: { checkInAt: new Date() },
  });
  return attendanceBoard(actor);
}

export async function checkOut(actor: SessionUser) {
  const today = karachiDate();
  const workDate = dateOnlyToDate(today);
  const existing = await prisma.attendance.findUnique({
    where: { userId_workDate: { userId: actor.id, workDate } },
  });
  if (!existing?.checkInAt) throw new HttpError(400, "Check in before you check out");
  if (existing.checkOutAt) throw new HttpError(400, "You already checked out today");
  await prisma.attendance.update({
    where: { id: existing.id },
    data: { checkOutAt: new Date() },
  });
  return attendanceBoard(actor);
}

export async function saveVoice(actor: SessionUser, audioBase64: string, mimeType: string) {
  const mime = mimeType.split(";")[0]?.trim().toLowerCase() || "";
  if (!VOICE_TYPES.has(mime)) throw new HttpError(400, "Record a voice note in the browser");
  let bytes: Buffer;
  try {
    bytes = Buffer.from(audioBase64, "base64");
  } catch {
    throw new HttpError(400, "That recording could not be read");
  }
  if (bytes.length < 32) throw new HttpError(400, "The recording is empty");
  if (bytes.length > MAX_VOICE_BYTES) throw new HttpError(400, "Keep the note under about three minutes");

  const today = karachiDate();
  const workDate = dateOnlyToDate(today);
  const existing = await prisma.attendance.findUnique({
    where: { userId_workDate: { userId: actor.id, workDate } },
  });
  if (!existing?.checkInAt) throw new HttpError(400, "Check in before you leave the day's note");
  await prisma.attendance.update({
    where: { id: existing.id },
    data: { voiceMime: mime, voiceData: new Uint8Array(bytes) },
  });
  return attendanceBoard(actor);
}

export async function voiceFile(actor: SessionUser, id: string) {
  const row = await prisma.attendance.findUnique({
    where: { id },
    select: { userId: true, voiceMime: true, voiceData: true },
  });
  if (!row?.voiceData || !row.voiceMime) throw new HttpError(404, "No voice note on this day");
  if (actor.role !== "ADMIN" && row.userId !== actor.id) {
    throw new HttpError(403, "You can play your own note");
  }
  return { mime: row.voiceMime, data: Buffer.from(row.voiceData) };
}
