import { HttpError } from "./auth";
import { dateOnlyToDate, isISODate, karachiDate } from "./dates";
import { prisma } from "./db";
import { containsClientName, genericizeClientNames, genericLinkedInDraft } from "./linkedin-draft";
import type { DailyLinkedInPostJSON } from "./types";

const IMAGE_URL_MAX = 2000;
const IMAGE_DATA_MAX = 1_500_000;
const HASHTAGS_MAX = 500;

export type LinkedInPostWrite = {
  dateKey?: string;
  topic?: string;
  competitorAngle?: string | null;
  content?: string;
  trendSource?: string | null;
  imageUrl?: string | null;
  hashtags?: string | string[] | null;
  status?: string;
};

function parseStatus(value: string | undefined, fallback: "draft" | "posted" = "draft"): "draft" | "posted" {
  const raw = (value || fallback).trim().toLowerCase();
  if (raw === "draft" || raw === "posted") return raw;
  throw new HttpError(400, "Status must be draft or posted");
}

export function parseLinkedInImageUrl(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") throw new HttpError(400, "imageUrl must be a string");
  const raw = value.trim();
  if (!raw) return null;
  if (raw.startsWith("https://")) {
    if (raw.length > IMAGE_URL_MAX) throw new HttpError(400, "Keep imageUrl under 2000 characters");
    try {
      const parsed = new URL(raw);
      if (parsed.protocol !== "https:") throw new Error("not https");
    } catch {
      throw new HttpError(400, "imageUrl must be an https:// URL or a data:image URL");
    }
    return raw;
  }
  if (/^data:image\/[a-zA-Z0-9.+-]+;base64,/i.test(raw) || /^data:image\/[a-zA-Z0-9.+-]+,/i.test(raw)) {
    if (raw.length > IMAGE_DATA_MAX) throw new HttpError(400, "Keep the LinkedIn image under about 1 MB");
    return raw;
  }
  throw new HttpError(400, "imageUrl must be an https:// URL or a data:image URL");
}

export function parseLinkedInHashtags(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  const parts = Array.isArray(value)
    ? value.map((item) => String(item))
    : typeof value === "string"
      ? value.split(/[\s,]+/)
      : null;
  if (!parts) throw new HttpError(400, "hashtags must be a string or an array of strings");
  const tags: string[] = [];
  const seen = new Set<string>();
  for (const part of parts) {
    const cleaned = part.trim().replace(/^#+/, "");
    if (!cleaned) continue;
    const tag = `#${cleaned.replace(/\s+/g, "")}`;
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    tags.push(tag);
  }
  if (tags.length === 0) return null;
  const joined = tags.join(" ");
  if (joined.length > HASHTAGS_MAX) throw new HttpError(400, "Keep hashtags under 500 characters");
  return joined;
}

export function linkedInCopyText(content: string, hashtags: string | null | undefined): string {
  const body = content.trim();
  const tags = (hashtags || "").trim();
  if (!tags) return body;
  if (body.includes(tags)) return body;
  return `${body}\n\n${tags}`;
}

function toJSON(row: {
  id: string;
  dateKey: string;
  topic: string;
  competitorAngle: string | null;
  content: string;
  trendSource: string | null;
  imageUrl: string | null;
  hashtags: string | null;
  status: string;
  postedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}): DailyLinkedInPostJSON {
  return {
    id: row.id,
    dateKey: row.dateKey,
    topic: row.topic,
    competitorAngle: row.competitorAngle,
    content: row.content,
    trendSource: row.trendSource,
    imageUrl: row.imageUrl,
    hashtags: row.hashtags,
    status: row.status === "posted" ? "posted" : "draft",
    postedAt: row.postedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function cleanDateKey(value: string | undefined) {
  const dateKey = (value || karachiDate()).trim();
  if (!isISODate(dateKey)) throw new HttpError(400, "Use a YYYY-MM-DD date");
  return dateKey;
}

export async function getLinkedInPost(dateKey?: string): Promise<DailyLinkedInPostJSON | null> {
  const row = await prisma.dailyLinkedInPost.findUnique({ where: { dateKey: cleanDateKey(dateKey) } });
  return row ? toJSON(row) : null;
}

export async function getTodayLinkedInPost(): Promise<DailyLinkedInPostJSON | null> {
  return getLinkedInPost();
}

export async function upsertLinkedInPost(input: LinkedInPostWrite): Promise<DailyLinkedInPostJSON> {
  const dateKey = cleanDateKey(input.dateKey);
  let topic = genericizeClientNames((input.topic || "").trim());
  let content = genericizeClientNames((input.content || "").trim());
  if (!topic) throw new HttpError(400, "Write the topic");
  if (!content) throw new HttpError(400, "Write the LinkedIn post");
  let forcedHashtags: string | null = null;
  if (containsClientName(`${topic}\n${content}`)) {
    const draft = genericLinkedInDraft(dateKey);
    topic = draft.topic;
    content = draft.content;
    forcedHashtags = draft.hashtags;
  }
  if (topic.length > 240) throw new HttpError(400, "Keep the topic under 240 characters");
  if (content.length > 8000) throw new HttpError(400, "Keep the post under 8000 characters");
  const status = parseStatus(input.status);
  const competitorAngle = input.competitorAngle?.trim() || null;
  const trendSource = input.trendSource?.trim() || null;
  const imageUrl = parseLinkedInImageUrl(input.imageUrl);
  const hashtags = forcedHashtags || parseLinkedInHashtags(input.hashtags);
  const postedAt = status === "posted" ? new Date() : null;
  const row = await prisma.dailyLinkedInPost.upsert({
    where: { dateKey },
    create: { dateKey, topic, competitorAngle, content, trendSource, imageUrl, hashtags, status, postedAt },
    update: {
      topic,
      competitorAngle,
      content,
      trendSource,
      imageUrl,
      hashtags,
      status,
      postedAt: status === "posted" ? postedAt : null,
    },
  });
  if (status === "posted") await markLinkedInTodoDone(dateKey);
  return toJSON(row);
}

export async function patchLinkedInPost(input: LinkedInPostWrite): Promise<DailyLinkedInPostJSON> {
  const dateKey = cleanDateKey(input.dateKey);
  const current = await prisma.dailyLinkedInPost.findUnique({ where: { dateKey } });
  if (!current) throw new HttpError(404, "No LinkedIn post is saved for that day");
  const status = input.status !== undefined ? parseStatus(input.status, current.status === "posted" ? "posted" : "draft") : undefined;
  const row = await prisma.dailyLinkedInPost.update({
    where: { dateKey },
    data: {
      topic: input.topic !== undefined ? genericizeClientNames(input.topic.trim()) || current.topic : undefined,
      competitorAngle: input.competitorAngle !== undefined ? genericizeClientNames(input.competitorAngle?.trim() || "") || null : undefined,
      content: input.content !== undefined ? genericizeClientNames(input.content.trim()) || current.content : undefined,
      trendSource: input.trendSource !== undefined ? input.trendSource?.trim() || null : undefined,
      imageUrl: input.imageUrl !== undefined ? parseLinkedInImageUrl(input.imageUrl) : undefined,
      hashtags: input.hashtags !== undefined ? parseLinkedInHashtags(input.hashtags) : undefined,
      status,
      postedAt: status === "posted" ? current.postedAt ?? new Date() : status === "draft" ? null : undefined,
    },
  });
  if (row.status === "posted") await markLinkedInTodoDone(dateKey);
  return toJSON(row);
}

async function markLinkedInTodoDone(dateKey: string) {
  const dueDate = dateOnlyToDate(dateKey);
  await prisma.founderTodo.updateMany({
    where: { routineKey: "linkedin-post", routineDate: dueDate, status: { not: "DONE" } },
    data: { status: "DONE", completedAt: new Date() },
  });
}
