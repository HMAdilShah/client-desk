import type { SessionUser } from "./auth";
import { karachiDate } from "./dates";
import { prisma } from "./db";

function monthWindow(month: string) {
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  const today = karachiDate();
  const value = match ? month : today.slice(0, 7);
  const [year, mon] = value.split("-").map(Number);
  const next = mon === 12 ? `${year + 1}-01-01` : `${year}-${String(mon + 1).padStart(2, "0")}-01`;
  return {
    month: value,
    start: new Date(`${value}-01T00:00:00+05:00`),
    end: new Date(`${next}T00:00:00+05:00`),
  };
}

export async function monthlyReport(actor: SessionUser, month?: string) {
  if (actor.role === "CLIENT") return { month: karachiDate().slice(0, 7), people: [] };
  const window = monthWindow(month || "");
  const admin = actor.role === "ADMIN";
  const [people, leads, activities] = await Promise.all([
    prisma.user.findMany({
      where: admin ? { role: { in: ["ADMIN", "MEMBER"] } } : { id: actor.id },
      orderBy: { name: "asc" },
      select: { id: true, name: true, role: true, receivesNewLeads: true },
    }),
    prisma.lead.findMany({
      select: { assigneeId: true, status: true, dateAdded: true, shares: { select: { userId: true } } },
    }),
    prisma.activity.findMany({
      where: { createdAt: { gte: window.start, lt: window.end }, kind: { not: "import" } },
      select: { userId: true, kind: true, body: true },
    }),
  ]);

  return {
    month: window.month,
    people: people.map((person) => {
      const mine = leads.filter(
        (lead) => lead.assigneeId === person.id || lead.shares.some((share) => share.userId === person.id),
      );
      const acts = activities.filter((activity) => activity.userId === person.id);
      const bodyHas = (text: string) => acts.filter((activity) => activity.body.includes(text)).length;
      return {
        id: person.id,
        name: person.name,
        role: person.role,
        receivesNewLeads: person.receivesNewLeads,
        openLeads: mine.filter((lead) => !["WON", "LOST", "NO_RESPONSE", "NOT_A_FIT"].includes(lead.status)).length,
        newThisMonth: mine.filter((lead) => lead.dateAdded >= window.start && lead.dateAdded < window.end).length,
        outreach: acts.filter((activity) => activity.kind === "outreach").length,
        contacted: bodyHas("Marked contacted") + bodyHas("→ Contacted"),
        replies: bodyHas("Logged a reply") + bodyHas("→ Replied"),
        won: bodyHas("→ Won"),
      };
    }),
  };
}
