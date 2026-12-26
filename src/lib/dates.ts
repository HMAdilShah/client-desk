const TZ = "Asia/Karachi";

export function karachiDate(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function karachiHour(now = new Date()): number {
  const hour = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    hour: "numeric",
    hourCycle: "h23",
  }).format(now);
  return Number(hour);
}

export function isISODate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function suggestedFollowUp(now = new Date()): string {
  return addDays(karachiDate(now), 3);
}

export function diffDays(from: string, to: string): number {
  const ms = Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`);
  return Math.round(ms / 86400000);
}

/** Monday 00:00 in Pakistan (UTC+5, no daylight saving). */
export function karachiWeekStart(now = new Date()): Date {
  const today = karachiDate(now);
  const [y, m, d] = today.split("-").map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const mondayOffset = weekday === 0 ? 6 : weekday - 1;
  const monday = addDays(today, -mondayOffset);
  const [Y, M, D] = monday.split("-").map(Number);
  return new Date(Date.UTC(Y, M - 1, D) - 5 * 60 * 60 * 1000);
}

export function dateOnlyToDate(isoDate: string): Date {
  return new Date(`${isoDate}T00:00:00.000Z`);
}

export function noonUtc(isoDate: string): Date {
  return new Date(`${isoDate}T12:00:00.000Z`);
}

export function dateToISODate(value: Date): string {
  const y = value.getUTCFullYear();
  const m = String(value.getUTCMonth() + 1).padStart(2, "0");
  const d = String(value.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatDateOnly(isoDate: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${isoDate}T00:00:00.000Z`));
}

export function formatStamp(iso: string | Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: TZ,
  }).format(new Date(iso));
}

export function formatLongDate(now = new Date()): string {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: TZ,
  }).format(now);
}

export function followUpLabel(
  date: string | null,
  today = karachiDate(),
): { tone: "overdue" | "today" | "soon" | "later" | "none"; text: string } {
  if (!date) return { tone: "none", text: "No follow-up" };
  if (date < today) {
    const days = diffDays(date, today);
    return { tone: "overdue", text: days === 1 ? "Overdue 1 day" : `Overdue ${days} days` };
  }
  if (date === today) return { tone: "today", text: "Due today" };
  const ahead = diffDays(today, date);
  if (ahead === 1) return { tone: "soon", text: "Due tomorrow" };
  if (ahead <= 7) return { tone: "soon", text: `Due in ${ahead} days` };
  return { tone: "later", text: formatDateOnly(date) };
}

export function greeting(now = new Date()): string {
  const hour = karachiHour(now);
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

/** 0 = Sunday … 6 = Saturday, using the calendar date itself. */
export function isoWeekday(isoDate: string): number {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** Previous studio day, skipping Sunday (Pakistan weekly off). Saturday still counts. */
export function previousWorkingDay(today = karachiDate()): string {
  let day = addDays(today, -1);
  while (isoWeekday(day) === 0) day = addDays(day, -1);
  return day;
}

export function karachiDayBounds(isoDate: string): { start: Date; end: Date } {
  return {
    start: new Date(`${isoDate}T00:00:00+05:00`),
    end: new Date(`${addDays(isoDate, 1)}T00:00:00+05:00`),
  };
}

export function weekdayLabel(isoDate: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${isoDate}T00:00:00.000Z`));
}
