import { prisma } from "./db";

export async function tradeSignalsEnabled(ownerId: string): Promise<boolean> {
  const row = await prisma.founderPref.findUnique({ where: { ownerId } });
  return row?.tradeSignalsOn !== false;
}

export async function setTradeSignalsEnabled(ownerId: string, on: boolean): Promise<boolean> {
  const row = await prisma.founderPref.upsert({
    where: { ownerId },
    create: { ownerId, tradeSignalsOn: on },
    update: { tradeSignalsOn: on },
  });
  return row.tradeSignalsOn;
}

export async function anyTradeSignalsEnabled(): Promise<boolean> {
  const admin = await prisma.user.findFirst({
    where: { role: "ADMIN" },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  if (!admin) return true;
  return tradeSignalsEnabled(admin.id);
}
