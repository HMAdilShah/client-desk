import { z } from "zod";
import { isISODate } from "./dates";
import { parseCategory, parsePlatform, parsePriority, parseStatus } from "./labels";
import { isHttpUrl } from "./urls";

const optionalText = (max: number) => z.string().trim().max(max).optional();

const dateField = z
  .string()
  .trim()
  .refine((value) => isISODate(value), "Use a YYYY-MM-DD date")
  .nullable()
  .optional();

export const leadFields = {
  clientName: z.string().trim().min(1, "Name is required").max(200),
  company: optionalText(200),
  location: optionalText(200),
  platform: z.string().trim().optional(),
  category: z.string().trim().optional(),
  priority: z.string().trim().optional(),
  status: z.string().trim().optional(),
  budget: optionalText(300),
  need: optionalText(8000),
  email: optionalText(500),
  phone: optionalText(300),
  whatsapp: optionalText(300),
  linkedin: optionalText(500),
  website: optionalText(500),
  otherSocials: optionalText(1000),
  message: optionalText(12000),
  notes: optionalText(12000),
  postUrl: z.string().trim().max(2000).nullable().optional(),
  assigneeId: z.string().trim().min(1).nullable().optional(),
  contactedOn: dateField,
  nextFollowUp: dateField,
  dateAdded: z
    .string()
    .trim()
    .refine((value) => isISODate(value), "Use a YYYY-MM-DD date")
    .optional(),
};

export const createLeadSchema = z.object({
  clientName: leadFields.clientName,
  company: leadFields.company,
  location: leadFields.location,
  platform: leadFields.platform,
  category: leadFields.category,
  priority: leadFields.priority,
  status: leadFields.status,
  budget: leadFields.budget,
  need: leadFields.need,
  email: leadFields.email,
  phone: leadFields.phone,
  whatsapp: leadFields.whatsapp,
  linkedin: leadFields.linkedin,
  website: leadFields.website,
  otherSocials: leadFields.otherSocials,
  message: leadFields.message,
  notes: leadFields.notes,
  postUrl: leadFields.postUrl,
  assigneeId: leadFields.assigneeId,
  contactedOn: leadFields.contactedOn,
  nextFollowUp: leadFields.nextFollowUp,
  dateAdded: leadFields.dateAdded,
});

export const patchLeadSchema = z
  .object({
    clientName: leadFields.clientName.optional(),
    company: leadFields.company,
    location: leadFields.location,
    platform: leadFields.platform,
    category: leadFields.category,
    priority: leadFields.priority,
    status: leadFields.status,
    budget: leadFields.budget,
    need: leadFields.need,
    email: leadFields.email,
    phone: leadFields.phone,
    whatsapp: leadFields.whatsapp,
    linkedin: leadFields.linkedin,
    website: leadFields.website,
    otherSocials: leadFields.otherSocials,
    message: leadFields.message,
    notes: leadFields.notes,
    postUrl: leadFields.postUrl,
    assigneeId: leadFields.assigneeId,
    contactedOn: leadFields.contactedOn,
    nextFollowUp: leadFields.nextFollowUp,
    dateAdded: leadFields.dateAdded,
  })
  .refine((value) => Object.values(value).some((item) => item !== undefined), "No changes");

export const activitySchema = z.object({
  kind: z.enum(["outreach", "note"]),
  body: z.string().trim().min(1, "Write an update").max(4000),
  nextFollowUp: z
    .string()
    .trim()
    .refine((value) => isISODate(value), "Use a YYYY-MM-DD date")
    .optional(),
});

export const actionSchema = z.object({
  action: z.enum(["contacted", "reply", "snooze", "no_response"]),
  note: z.string().trim().max(2000).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email").max(200),
  password: z.string().min(1, "Enter your password").max(200),
});

export const memberSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  email: z.string().trim().email("Enter a valid email").max(200),
  password: z.string().min(8, "Use at least 8 characters").max(200),
  role: z.enum(["ADMIN", "MEMBER", "CLIENT"]).optional(),
  duty: z.enum(["ALL", "OUTREACH", "DELIVERY"]).optional(),
  projectIds: z.array(z.string().min(1)).max(20).optional(),
});

const ingestLeadSchema = z.object({
  postUrl: z.string().trim().min(1, "postUrl is required").max(2000),
  clientName: z.string().trim().min(1, "clientName is required").max(200),
  company: optionalText(200),
  location: optionalText(200),
  platform: z.string().trim().min(1, "platform is required"),
  category: z.string().trim().min(1, "category is required"),
  priority: z.string().trim().optional(),
  status: z.string().trim().optional(),
  budget: optionalText(300),
  need: optionalText(8000),
  email: optionalText(500),
  phone: optionalText(300),
  whatsapp: optionalText(300),
  linkedin: optionalText(500),
  website: optionalText(500),
  otherSocials: optionalText(1000),
  message: optionalText(12000),
  notes: optionalText(12000),
  dateAdded: z.string().trim().optional(),
  nextFollowUp: z.string().trim().nullable().optional(),
  contactedOn: z.string().trim().nullable().optional(),
});

export type IngestLeadInput = z.infer<typeof ingestLeadSchema>;

export function parseIngestBody(body: unknown): { leads: IngestLeadInput[] } | { error: string } {
  if (!Array.isArray(body)) {
    return { error: "Body must be a JSON array of leads" };
  }
  if (body.length > 200) {
    return { error: "Send at most 200 leads at a time" };
  }
  const leads: IngestLeadInput[] = [];
  for (let i = 0; i < body.length; i += 1) {
    const parsed = ingestLeadSchema.safeParse(body[i]);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      return { error: `Lead ${i + 1}: ${issue?.message || "invalid"}` };
    }
    if (!isHttpUrl(parsed.data.postUrl)) {
      return { error: `Lead ${i + 1}: postUrl must be an http(s) URL` };
    }
    if (!parsePlatform(parsed.data.platform)) {
      return { error: `Lead ${i + 1}: platform must be X, Reddit, LinkedIn, Freelancer, website, forum, or other` };
    }
    if (!parseCategory(parsed.data.category)) {
      return { error: `Lead ${i + 1}: category must be mobile app, web, dashboard, design, or social media` };
    }
    if (parsed.data.priority && !parsePriority(parsed.data.priority)) {
      return { error: `Lead ${i + 1}: priority must be High, Med, or Low` };
    }
    if (parsed.data.status && !parseStatus(parsed.data.status)) {
      return { error: `Lead ${i + 1}: status is not a pipeline status` };
    }
    for (const key of ["dateAdded", "nextFollowUp", "contactedOn"] as const) {
      const value = parsed.data[key];
      if (value && !isISODate(value)) {
        return { error: `Lead ${i + 1}: ${key} must be YYYY-MM-DD` };
      }
    }
    leads.push(parsed.data);
  }
  return { leads };
}
