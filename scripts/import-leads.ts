import { readFileSync } from "fs";
import * as XLSX from "xlsx";
import { normalizeUrl } from "../src/lib/urls";

export type MappedLead = {
  clientName: string;
  company: string;
  location: string;
  platform: "X" | "REDDIT" | "LINKEDIN" | "FREELANCER" | "WEBSITE" | "FORUM" | "OTHER";
  category: "MOBILE_APP" | "WEB" | "DASHBOARD" | "DESIGN" | "SOCIAL_MEDIA";
  priority: "HIGH" | "MED" | "LOW";
  status: "TO_CONTACT";
  budget: string;
  need: string;
  email: string;
  phone: string;
  whatsapp: string;
  linkedin: string;
  website: string;
  otherSocials: string;
  message: string;
  notes: string;
  postUrl: string | null;
  dateAdded: string;
  nextFollowUp: string | null;
  datedFromSheet: boolean;
};

export type Classified =
  | { action: "import"; rowNumber: number; name: string; lead: MappedLead }
  | { action: "exclude"; rowNumber: number; name: string; india: string[]; upwork: boolean };

const INDIA_CITIES = [
  "bengaluru", "bangalore", "mumbai", "bombay", "delhi", "new delhi", "kolkata", "calcutta",
  "chennai", "madras", "hyderabad", "pune", "ahmedabad", "jaipur", "lucknow", "kochi", "cochin",
  "indore", "chandigarh", "noida", "gurgaon", "gurugram", "greater noida", "surat", "nagpur",
  "vadodara", "baroda", "coimbatore", "thiruvananthapuram", "trivandrum", "bhopal", "patna",
  "visakhapatnam", "vizag", "ludhiana", "agra", "nashik", "faridabad", "meerut", "rajkot",
  "varanasi", "srinagar", "amritsar", "prayagraj", "allahabad", "ranchi", "jabalpur", "gwalior",
  "vijayawada", "jodhpur", "madurai", "raipur", "kota", "guwahati", "mysuru", "mysore",
  "ghaziabad", "dehradun", "mangaluru", "mangalore", "kozhikode", "calicut", "kanpur",
  "bhubaneswar", "jamshedpur", "panipat", "goa", "thane", "navi mumbai", "secunderabad",
  "anand", "roorkee", "gangtok", "kharar", "shillong", "mohali", "panchkula", "zirakpur",
  "imphal", "aizawl", "agartala", "itanagar", "kohima", "siliguri", "darjeeling", "dhanbad",
  "jammu", "jalandhar", "bathinda", "karnal", "rohtak", "hisar", "aligarh", "bareilly",
  "moradabad", "haridwar", "rishikesh", "shimla", "udaipur", "howrah", "cuttack",
];

export function excelSerialToISO(serial: number): string {
  const ms = Date.UTC(1899, 11, 30) + Math.round(serial) * 86400000;
  return new Date(ms).toISOString().slice(0, 10);
}

if (excelSerialToISO(46370) !== "2026-12-14") {
  throw new Error(`Excel date conversion failed: ${excelSerialToISO(46370)}`);
}

export function loadSheet(path: string): Record<string, unknown>[] {
  const workbook = XLSX.read(readFileSync(path), { type: "buffer", cellDates: false });
  const sheet = workbook.Sheets.Leads || workbook.Sheets[workbook.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "", raw: true });
  return rows.map((row) => {
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(row)) out[String(key).trim()] = value;
    return out;
  });
}

function cell(row: Record<string, unknown>, key: string): string {
  const value = row[key];
  if (value == null) return "";
  return String(value).trim();
}

function unique(values: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const value of values) {
    const cleaned = value.trim().replace(/\s+/g, " ");
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
  }
  return out;
}

function extractEmails(text: string): string[] {
  return unique(text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || []);
}

function extractPhones(text: string): string[] {
  const source = text
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, " ")
    .replace(/@[A-Za-z0-9_]+/g, " ");
  const matches = source.match(/(?:\+\d{1,3}[\s.-]?)?\d(?:[\d\s().-]*\d){6,}/g) || [];
  const phones: string[] = [];
  for (const match of matches) {
    const compact = match.trim().replace(/\s+/g, " ");
    const digits = compact.replace(/\D/g, "");
    if (digits.length < 7 || digits.length > 15) continue;
    if (/^(19|20)\d{2}$/.test(digits)) continue;
    const shaped = /[+\s().-]/.test(compact) || digits.length >= 10;
    if (!shaped) continue;
    phones.push(compact);
  }
  return unique(phones);
}

function titleCity(city: string): string {
  return city.replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

export function indiaReasons(row: Record<string, unknown>): string[] {
  const text = Object.values(row).map((value) => (value == null ? "" : String(value))).join("\n");
  const low = text.toLowerCase();
  const reasons: string[] = [];
  const mentionsIndia = /\bindia\b/.test(low) || /\bindian\b/.test(low);
  const mentionsInr = text.includes("₹") || /\binr\b/i.test(text);
  if (mentionsIndia) reasons.push("India mentioned");
  if (mentionsInr) reasons.push("budget in ₹ or INR");

  const cities: string[] = [];
  for (const city of INDIA_CITIES) {
    const pattern = new RegExp(`\\b${city.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
    if (pattern.test(text)) cities.push(city);
  }
  const mentionsPakistan = /\bpakistan\b/i.test(text);
  const onlyHyderabad = cities.length > 0 && cities.every((city) => city === "hyderabad");
  if (!(onlyHyderabad && mentionsPakistan && !mentionsIndia && !mentionsInr) && cities.length) {
    reasons.push(`Indian city: ${cities.map(titleCity).join(", ")}`);
  }
  return reasons;
}

export function isUpwork(row: Record<string, unknown>): boolean {
  return Object.values(row).some((value) => String(value ?? "").toLowerCase().includes("upwork.com"));
}

function platformFromUrl(url: string): MappedLead["platform"] {
  let host = url.toLowerCase();
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    /* keep raw */
  }
  if (host.includes("reddit.com")) return "REDDIT";
  if (host === "x.com" || host.endsWith(".x.com") || host.includes("twitter.com")) return "X";
  if (host.includes("linkedin.com")) return "LINKEDIN";
  if (host.includes("freelancer.com")) return "FREELANCER";
  if (host.includes("discourse") || host.includes("forum")) return "FORUM";
  if (host.includes("freelancermap.com")) return "OTHER";
  return "WEBSITE";
}

function inferCategory(row: Record<string, unknown>): MappedLead["category"] {
  const sheetCategory = cell(row, "Category").toLowerCase();
  if (sheetCategory.includes("design")) return "DESIGN";
  const text = `${cell(row, "What they lack / opportunity")} ${cell(row, "Suggested offer")}`.toLowerCase();
  if (/\b(ux designer|ui designer|brand designer|branding)\b/.test(text) && !/\b(flutter|android|ios)\b/.test(text)) {
    return "DESIGN";
  }
  const mobile = /\b(flutter|mobile app|android|ios|play store)\b/.test(text);
  const social = /\bsocial media\b/.test(text);
  const web = /\b(website|web app|landing page|web admin)\b/.test(text);
  const dash = /\bdashboard\b/.test(text);
  if (social && !mobile && !web) return "SOCIAL_MEDIA";
  if (mobile) return "MOBILE_APP";
  if (web) return "WEB";
  if (dash) return "DASHBOARD";
  return "MOBILE_APP";
}

function inferPriority(value: string): MappedLead["priority"] {
  const low = value.toLowerCase();
  if (low.startsWith("h")) return "HIGH";
  if (low.startsWith("l")) return "LOW";
  return "MED";
}

function toISODate(year: number, month: number, day: number): string | null {
  const iso = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const check = new Date(`${iso}T00:00:00.000Z`);
  if (check.getUTCFullYear() !== year || check.getUTCMonth() + 1 !== month || check.getUTCDate() !== day) return null;
  return iso;
}

function parsePosted(notes: string): string | null {
  const months: Record<string, number> = {
    jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
    jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
  };
  const match = notes.match(
    /\b(?:posted\s+)?(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:\s*[-–]\s*\d{1,2})?,?\s+(\d{4})/i,
  );
  if (match) {
    const month = months[match[1].slice(0, 3).toLowerCase()];
    return toISODate(Number(match[3]), month, Number(match[2]));
  }
  const bare = notes.match(
    /\bposted\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})\b/i,
  );
  if (!bare) return null;
  return toISODate(2026, months[bare[1].slice(0, 3).toLowerCase()], Number(bare[2]));
}

function parseFollowUp(value: unknown): string | null {
  if (value == null || value === "") return null;
  if (typeof value === "number" && Number.isFinite(value)) return excelSerialToISO(value);
  const text = String(value).trim();
  if (!text) return null;
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) return text.slice(0, 10);
  if (/^\d+(\.\d+)?$/.test(text)) return excelSerialToISO(Number(text));
  return null;
}

function extractBudget(row: Record<string, unknown>): string {
  const text = `${cell(row, "What they lack / opportunity")}\n${cell(row, "Notes")}`;
  const patterns = [
    /₹\s?[\d,]+(?:\s*(?:-|–|to)\s*₹?\s?[\d,]+)?(?:\s*(?:\/|per)\s*(?:hr|hour|day|month|week))?/i,
    /(?:C\$|A\$|[$£€])\s?[\d,]+(?:k)?(?:\s*(?:-|–|to)\s*(?:C\$|A\$|[$£€])?\s?[\d,]+(?:k)?)?(?:\s*(?:\/|per)\s*(?:hr|hour|day|month|week))?/i,
    /\b(?:usd|eur|gbp|pkr|aed|inr)\s?[\d,]+(?:\s*(?:-|–|to)\s*[\d,]+)?(?:\s*(?:\/|per)\s*(?:hr|hour|day|month|week))?/i,
    /\b[\d,]+\s*(?:\/|per)\s*(?:hr|hour|day)\b/i,
    /\b(?:budget|pay)\s*:\s*[^.]{0,120}/i,
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) return match[0].replace(/\s+/g, " ").trim().slice(0, 160);
  }
  return "";
}

function parseIdentity(raw: string, sheetCategory: string): { clientName: string; company: string } {
  let name = raw.trim().replace(/^(upwork client|freelancer\.com client|freelancermap)\s*:\s*/i, "");
  const paren = name.match(/^(@[A-Za-z0-9_]+)\s+\((.+)\)\s*$/);
  if (paren) return { clientName: paren[1], company: paren[2].split(",")[0].trim() };
  if (/business owner/i.test(sheetCategory)) return { clientName: name, company: name };
  if (/(gmbh|ltd|llc|inc\b|associates|institute)/i.test(name)) return { clientName: name, company: name };
  return { clientName: name, company: "" };
}

function classifyPhones(contact: string): { phone: string[]; whatsapp: string[] } {
  const phone: string[] = [];
  const whatsapp: string[] = [];
  const segments = contact.split(/;|\n/).map((part) => part.trim()).filter(Boolean);
  const parts = segments.length ? segments : contact.trim() ? [contact.trim()] : [];
  for (const segment of parts) {
    const numbers = extractPhones(segment);
    if (!numbers.length) continue;
    const low = segment.toLowerCase();
    const isWa = /whats?\s?app/.test(low);
    const isPhone = /\b(phone|mobile|tel|call)\b/.test(low);
    if (isWa) whatsapp.push(...numbers);
    if (isPhone || (!isWa && !isPhone)) phone.push(...numbers);
  }
  return { phone: unique(phone), whatsapp: unique(whatsapp) };
}

function extractSocials(contact: string, clientName: string, sourceUrl: string): { linkedin: string; website: string; other: string } {
  const urls = contact.match(/https?:\/\/[^\s,)]+/gi) || [];
  const other: string[] = [];
  let linkedin = "";
  let website = "";
  const source = sourceUrl ? normalizeUrl(sourceUrl) : "";
  for (let url of urls) {
    url = url.replace(/[.,]+$/, "");
    if (source && normalizeUrl(url) === source) continue;
    let host = "";
    try {
      host = new URL(url).hostname.toLowerCase();
    } catch {
      continue;
    }
    if (host.includes("linkedin.com")) {
      if (!linkedin) linkedin = url;
      continue;
    }
    if (
      host.includes("instagram.com") ||
      host.includes("facebook.com") ||
      host === "x.com" ||
      host.endsWith(".x.com") ||
      host.includes("twitter.com") ||
      host.includes("tiktok.com") ||
      host.includes("youtube.com")
    ) {
      other.push(url);
      continue;
    }
    if (host.includes("upwork.com") || host.includes("freelancer.com") || host.includes("reddit.com") || host.includes("freelancermap.com")) {
      continue;
    }
    if (!website) website = url;
  }

  const handle = contact.match(/\b(?:X|Twitter)\s*:\s*@([A-Za-z0-9_]{2,})/i);
  if (handle) other.push(`X: @${handle[1]}`);
  const xUrl = contact.match(/\b(?:X|Twitter)\s*:\s*(https?:\/\/(?:x|twitter)\.com\/[A-Za-z0-9_]+)/i);
  if (xUrl && !other.some((item) => item.includes(xUrl[1]))) other.push(xUrl[1]);

  if (!other.some((item) => item.toLowerCase().includes("instagram.com"))) {
    const instagram = contact.match(/instagram\s+@?([A-Za-z0-9._]{2,})/i);
    if (instagram && !["from", "its", "the", "and", "http", "https"].includes(instagram[1].toLowerCase())) {
      other.push(`Instagram: @${instagram[1].replace(/^@/, "")}`);
    }
  }

  if (clientName.startsWith("@")) {
    const handleOnly = clientName.split(/\s/)[0];
    if (!other.some((item) => item.toLowerCase().includes(handleOnly.slice(1).toLowerCase()))) {
      other.push(`X: ${handleOnly}`);
    }
  }

  const linkedinRest = contact.match(/https?:\/\/(?:[\w.-]+\.)?linkedin\.com\/[^\s,)]+/i);
  if (!linkedin && linkedinRest) linkedin = linkedinRest[0];

  return { linkedin, website, other: unique(other).join(" · ") };
}

function mapRow(row: Record<string, unknown>, fallbackDate: string): MappedLead {
  const sheetCategory = cell(row, "Category");
  const identity = parseIdentity(cell(row, "Business or person"), sheetCategory);
  const contact = cell(row, "Contact (email/phone/profile URL)");
  const source = cell(row, "Source link");
  const notes = cell(row, "Notes");
  const phones = classifyPhones(contact);
  let emails = extractEmails(contact);
  if (!emails.length) {
    const rest = Object.entries(row)
      .filter(([key]) => key !== "Personal message" && key !== "Contact (email/phone/profile URL)")
      .map(([, value]) => String(value ?? ""))
      .join("\n");
    emails = extractEmails(rest);
  }
  const socials = extractSocials(`${contact}\n${source}`, identity.clientName, source);
  const posted = parsePosted(`${notes}\n${cell(row, "What they lack / opportunity")}`);
  const noteParts = [
    notes,
    cell(row, "Best channel") ? `Best channel: ${cell(row, "Best channel")}` : "",
    cell(row, "Suggested offer") ? `Suggested offer: ${cell(row, "Suggested offer")}` : "",
    cell(row, "Industry") ? `Industry: ${cell(row, "Industry")}` : "",
  ].filter(Boolean);

  const location = cell(row, "City/Country")
    .replace(/^not stated$/i, "")
    .replace(/^not stated\s*/i, "")
    .replace(/^\((.*)\)$/, "$1")
    .trim();
  return {
    clientName: identity.clientName || "Untitled lead",
    company: identity.company,
    location,
    platform: source ? platformFromUrl(source) : "OTHER",
    category: inferCategory(row),
    priority: inferPriority(cell(row, "Priority")),
    status: "TO_CONTACT",
    budget: extractBudget(row),
    need: cell(row, "What they lack / opportunity"),
    email: emails.join(", "),
    phone: phones.phone.join(", "),
    whatsapp: phones.whatsapp.join(", "),
    linkedin: socials.linkedin,
    website: socials.website,
    otherSocials: socials.other,
    message: cell(row, "Personal message"),
    notes: noteParts.join("\n\n"),
    postUrl: source ? normalizeUrl(source) : null,
    dateAdded: posted || fallbackDate,
    nextFollowUp: parseFollowUp(row["Follow-up date"]),
    datedFromSheet: Boolean(posted),
  };
}

export function classifyRows(rows: Record<string, unknown>[], fallbackDate: string): Classified[] {
  return rows.map((row, index) => {
    const name = cell(row, "Business or person") || "Untitled lead";
    const india = indiaReasons(row);
    const upwork = isUpwork(row);
    if (india.length || upwork) {
      return { action: "exclude", rowNumber: index + 2, name, india, upwork };
    }
    return { action: "import", rowNumber: index + 2, name, lead: mapRow(row, fallbackDate) };
  });
}
