import { HttpError } from "./auth";
import type { TodoCategoryKey, TodoPriorityKey, TodoStatusKey } from "./types";

export const TODO_CATEGORY_LABEL: Record<TodoCategoryKey, string> = {
  TRADING: "Trading (Exness)",
  OUTREACH: "Client Outreach",
  TEAM: "Team & Reports",
  AGENCY: "ZephyrSols & Agency",
  GENERAL: "General",
};

export const TODO_PRIORITY_LABEL: Record<TodoPriorityKey, string> = {
  HIGH: "High",
  MEDIUM: "Medium",
  LOW: "Low",
};

export const TODO_STATUS_LABEL: Record<TodoStatusKey, string> = {
  PENDING: "Pending",
  IN_PROGRESS: "In Progress",
  DONE: "Done",
};

const CATEGORIES = new Set<string>(Object.keys(TODO_CATEGORY_LABEL));
const PRIORITIES = new Set<string>(Object.keys(TODO_PRIORITY_LABEL));
const STATUSES = new Set<string>(Object.keys(TODO_STATUS_LABEL));

export function parseCategory(value: string | undefined, fallback: TodoCategoryKey = "GENERAL"): TodoCategoryKey {
  const key = (value || fallback).trim().toUpperCase().replace(/\s+/g, "_");
  if (key === "TRADING_(EXNESS)" || key === "TRADING_EXNESS") return "TRADING";
  if (key === "CLIENT_OUTREACH") return "OUTREACH";
  if (key === "TEAM_&_REPORTS" || key === "TEAM_AND_REPORTS") return "TEAM";
  if (key === "ZEPHYRSOLS_&_AGENCY" || key === "ZEPHYRSOLS" || key === "LINKEDIN_&_BRAND" || key === "LINKEDIN") return "AGENCY";
  if (!CATEGORIES.has(key)) throw new HttpError(400, "Unknown category");
  return key as TodoCategoryKey;
}

export function parsePriority(value: string | undefined, fallback: TodoPriorityKey = "MEDIUM"): TodoPriorityKey {
  const raw = (value || fallback).trim().toUpperCase();
  const key = raw === "MED" ? "MEDIUM" : raw;
  if (!PRIORITIES.has(key)) throw new HttpError(400, "Unknown priority");
  return key as TodoPriorityKey;
}

export function parseStatus(value: string | undefined, fallback: TodoStatusKey = "PENDING"): TodoStatusKey {
  const raw = (value || fallback).trim().toUpperCase().replace(/\s+/g, "_");
  if (!STATUSES.has(raw)) throw new HttpError(400, "Unknown status");
  return raw as TodoStatusKey;
}
