export const PIPELINE = [
  "TO_CONTACT",
  "CONTACTED",
  "REPLIED",
  "IN_DISCUSSION",
  "PROPOSAL_SENT",
  "WON",
] as const;

export const OUTCOMES = ["LOST", "NO_RESPONSE", "NOT_A_FIT"] as const;

export const ALL_STATUSES = [...PIPELINE, ...OUTCOMES] as const;

export const TERMINAL = new Set<string>(["WON", "LOST", "NO_RESPONSE", "NOT_A_FIT"]);

export const STATUS_LABEL: Record<string, string> = {
  TO_CONTACT: "To contact",
  CONTACTED: "Contacted",
  REPLIED: "Replied",
  IN_DISCUSSION: "In discussion",
  PROPOSAL_SENT: "Proposal sent",
  WON: "Won",
  LOST: "Lost",
  NO_RESPONSE: "No response",
  NOT_A_FIT: "Not a fit",
};

export const PLATFORM_LABEL: Record<string, string> = {
  X: "X",
  REDDIT: "Reddit",
  LINKEDIN: "LinkedIn",
  FREELANCER: "Freelancer",
  WEBSITE: "Website",
  FORUM: "Forum",
  OTHER: "Other",
};

export const CATEGORY_LABEL: Record<string, string> = {
  MOBILE_APP: "Mobile app",
  WEB: "Web",
  DASHBOARD: "Dashboard",
  DESIGN: "Design",
  SOCIAL_MEDIA: "Social media",
};

export const PRIORITY_LABEL: Record<string, string> = {
  HIGH: "High",
  MED: "Med",
  LOW: "Low",
};

export const PRIORITY_RANK: Record<string, number> = { High: 0, Med: 1, Low: 2 };

function matchKey(table: Record<string, string>, input: string): string | null {
  const s = input.trim().toLowerCase();
  for (const [key, label] of Object.entries(table)) {
    if (key.toLowerCase() === s || label.toLowerCase() === s) return key;
  }
  return null;
}

export function parseStatus(input: string): string | null {
  return matchKey(STATUS_LABEL, input);
}

export function parsePlatform(input: string): string | null {
  return matchKey(PLATFORM_LABEL, input);
}

export function parseCategory(input: string): string | null {
  return matchKey(CATEGORY_LABEL, input);
}

export function parsePriority(input: string): string | null {
  const s = input.trim().toLowerCase();
  if (s === "high") return "HIGH";
  if (s === "med" || s === "medium") return "MED";
  if (s === "low") return "LOW";
  return null;
}

export function hasDirectContact(lead: {
  email?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
}): boolean {
  return Boolean(lead.email?.trim() || lead.phone?.trim() || lead.whatsapp?.trim());
}

export function statusTone(label: string): string {
  switch (label) {
    case "Contacted":
      return "bg-sky-100 text-sky-900";
    case "Replied":
      return "bg-pine-soft text-pine-dark";
    case "In discussion":
      return "bg-indigo-100 text-indigo-900";
    case "Proposal sent":
      return "bg-gold-soft text-gold";
    case "Won":
      return "bg-emerald-100 text-emerald-900";
    case "Lost":
      return "bg-rose-100 text-rose-900";
    case "No response":
      return "bg-[#ece7df] text-mute";
    case "Not a fit":
      return "bg-[#ece7df] text-stone-500";
    default:
      return "bg-white text-ink ring-1 ring-line";
  }
}

export function priorityTone(label: string): string {
  if (label === "High") return "bg-clay-soft text-clay";
  if (label === "Med") return "bg-gold-soft text-gold";
  return "bg-[#ece7df] text-mute";
}
