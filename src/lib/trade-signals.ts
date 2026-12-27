import { HttpError } from "./auth";
import { karachiDate } from "./dates";
import { prisma } from "./db";
import type { TradeSignalJSON, TradeSignalStatus } from "./types";

export type TradeSignalWrite = {
  signalKey?: string;
  symbol?: string;
  category?: string;
  direction?: string;
  timeframe?: string;
  orderType?: string;
  entry?: string;
  sl?: string;
  tp1?: string | null;
  tp2?: string | null;
  tp3?: string | null;
  risk?: string;
  cancelIf?: string | null;
  notes?: string | null;
  status?: string;
  forceStatus?: boolean;
  date?: string;
};

const STATUSES: TradeSignalStatus[] = ["pending", "accepted", "rejected", "done"];
const DECIDED: TradeSignalStatus[] = ["accepted", "rejected", "done"];

function parseStatus(value: string | undefined, fallback: TradeSignalStatus = "pending"): TradeSignalStatus {
  const raw = (value || fallback).trim().toLowerCase();
  if (STATUSES.includes(raw as TradeSignalStatus)) return raw as TradeSignalStatus;
  throw new HttpError(400, "Status must be pending, accepted, rejected, or done");
}

function optionalText(value: string | null | undefined, max: number, label: string): string | null {
  if (value === undefined || value === null) return null;
  const text = String(value).trim();
  if (!text) return null;
  if (text.length > max) throw new HttpError(400, `Keep ${label} under ${max} characters`);
  return text;
}

function requiredText(value: string | undefined, max: number, label: string): string {
  const text = (value || "").trim();
  if (!text) throw new HttpError(400, `Write the ${label}`);
  if (text.length > max) throw new HttpError(400, `Keep ${label} under ${max} characters`);
  return text;
}

function slugPart(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function makeSignalKey(input: TradeSignalWrite) {
  const given = (input.signalKey || "").trim();
  if (given) {
    if (given.length > 160) throw new HttpError(400, "Keep the signal key under 160 characters");
    return given;
  }
  const symbol = slugPart(input.symbol || "");
  const direction = slugPart(input.direction || "");
  const date = (input.date || karachiDate()).trim();
  if (!symbol || !direction) throw new HttpError(400, "Send a signalKey, or a symbol and direction");
  return `${symbol}-${direction}-${date}`;
}

function toJSON(row: {
  id: string;
  signalKey: string;
  symbol: string;
  category: string;
  direction: string;
  timeframe: string;
  orderType: string;
  entry: string;
  sl: string;
  tp1: string | null;
  tp2: string | null;
  tp3: string | null;
  risk: string;
  cancelIf: string | null;
  notes: string | null;
  status: string;
  decidedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}): TradeSignalJSON {
  return {
    id: row.id,
    signalKey: row.signalKey,
    symbol: row.symbol,
    category: row.category,
    direction: row.direction,
    timeframe: row.timeframe,
    orderType: row.orderType,
    entry: row.entry,
    sl: row.sl,
    tp1: row.tp1,
    tp2: row.tp2,
    tp3: row.tp3,
    risk: row.risk,
    cancelIf: row.cancelIf,
    notes: row.notes,
    status: parseStatus(row.status),
    decidedAt: row.decidedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function decidedAtFor(status: TradeSignalStatus) {
  return DECIDED.includes(status) ? new Date() : null;
}

function cleanCreate(input: TradeSignalWrite) {
  const status = parseStatus(input.status);
  return {
    signalKey: makeSignalKey(input),
    symbol: requiredText(input.symbol, 40, "symbol"),
    category: (input.category || "v3").trim().slice(0, 40) || "v3",
    direction: requiredText(input.direction, 24, "direction"),
    timeframe: (input.timeframe || "4H").trim().slice(0, 16) || "4H",
    orderType: (input.orderType || "limit").trim().slice(0, 24) || "limit",
    entry: requiredText(input.entry, 80, "entry"),
    sl: requiredText(input.sl, 80, "stop loss"),
    tp1: optionalText(input.tp1, 80, "TP1"),
    tp2: optionalText(input.tp2, 80, "TP2"),
    tp3: optionalText(input.tp3, 80, "TP3"),
    risk: (input.risk || "1%").trim().slice(0, 24) || "1%",
    cancelIf: optionalText(input.cancelIf, 400, "cancel condition"),
    notes: optionalText(input.notes, 2000, "notes"),
    status,
    decidedAt: decidedAtFor(status),
  };
}

export function parseTradeSignalBody(body: unknown): TradeSignalWrite[] {
  const list = Array.isArray(body)
    ? body
    : body && typeof body === "object"
      ? [body]
      : null;
  if (!list) throw new HttpError(400, "Send a trade signal object or an array of them");
  if (list.length === 0) throw new HttpError(400, "Send at least one trade signal");
  if (list.length > 100) throw new HttpError(400, "Send at most 100 trade signals at a time");
  return list as TradeSignalWrite[];
}

export async function listTradeSignals(status?: string | null): Promise<TradeSignalJSON[]> {
  const where = status ? { status: parseStatus(status) } : undefined;
  const rows = await prisma.tradeSignal.findMany({
    where,
    orderBy: { createdAt: "desc" },
  });
  return rows.map(toJSON);
}

export async function listDashboardTradeSignals(): Promise<TradeSignalJSON[]> {
  const [active, closed] = await Promise.all([
    prisma.tradeSignal.findMany({
      where: { status: { in: ["pending", "accepted"] } },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    prisma.tradeSignal.findMany({
      where: { status: { in: ["rejected", "done"] } },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
  ]);
  const remaining = Math.max(0, 50 - active.length);
  return [...active, ...closed.slice(0, remaining)]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .map(toJSON);
}

export async function upsertTradeSignals(items: TradeSignalWrite[]): Promise<TradeSignalJSON[]> {
  const saved: TradeSignalJSON[] = [];
  for (const item of items) {
    const signalKey = makeSignalKey(item);
    const current = await prisma.tradeSignal.findUnique({ where: { signalKey } });
    if (!current) {
      const data = cleanCreate({ ...item, signalKey });
      const row = await prisma.tradeSignal.create({ data });
      saved.push(toJSON(row));
      continue;
    }
    const nextStatus = item.forceStatus ? parseStatus(item.status, parseStatus(current.status)) : parseStatus(current.status);
    const keepDecision = !item.forceStatus && DECIDED.includes(parseStatus(current.status));
    const row = await prisma.tradeSignal.update({
      where: { signalKey },
      data: {
        category: item.category !== undefined ? (item.category.trim().slice(0, 40) || current.category) : undefined,
        timeframe: item.timeframe !== undefined ? (item.timeframe.trim().slice(0, 16) || current.timeframe) : undefined,
        orderType: item.orderType !== undefined ? (item.orderType.trim().slice(0, 24) || current.orderType) : undefined,
        entry: item.entry !== undefined ? requiredText(item.entry, 80, "entry") : undefined,
        sl: item.sl !== undefined ? requiredText(item.sl, 80, "stop loss") : undefined,
        tp1: item.tp1 !== undefined ? optionalText(item.tp1, 80, "TP1") : undefined,
        tp2: item.tp2 !== undefined ? optionalText(item.tp2, 80, "TP2") : undefined,
        tp3: item.tp3 !== undefined ? optionalText(item.tp3, 80, "TP3") : undefined,
        risk: item.risk !== undefined ? (item.risk.trim().slice(0, 24) || current.risk) : undefined,
        cancelIf: item.cancelIf !== undefined ? optionalText(item.cancelIf, 400, "cancel condition") : undefined,
        notes: item.notes !== undefined ? optionalText(item.notes, 2000, "notes") : undefined,
        status: keepDecision ? undefined : nextStatus,
        decidedAt: keepDecision ? undefined : item.forceStatus ? decidedAtFor(nextStatus) : undefined,
      },
    });
    saved.push(toJSON(row));
  }
  return saved;
}

export async function patchTradeSignal(input: { id?: string; signalKey?: string; status?: string }): Promise<TradeSignalJSON> {
  const id = (input.id || "").trim();
  const signalKey = (input.signalKey || "").trim();
  if (!id && !signalKey) throw new HttpError(400, "Send an id or signalKey");
  if (!input.status) throw new HttpError(400, "Send a status");
  const status = parseStatus(input.status);
  const current = id
    ? await prisma.tradeSignal.findUnique({ where: { id } })
    : await prisma.tradeSignal.findUnique({ where: { signalKey } });
  if (!current) throw new HttpError(404, "That trade signal is gone");
  const row = await prisma.tradeSignal.update({
    where: { id: current.id },
    data: { status, decidedAt: decidedAtFor(status) },
  });
  return toJSON(row);
}
