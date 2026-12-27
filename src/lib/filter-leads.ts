import { addDays, karachiDate } from "./dates";
import { PRIORITY_RANK, TERMINAL } from "./labels";
import type { LeadJSON } from "./types";

export type LeadFilters = {
  q: string;
  status: string;
  priority: string;
  platform: string;
  assigned: string;
  contact: string;
  due: string;
  added: string;
  sort: string;
};

export const emptyFilters: LeadFilters = {
  q: "",
  status: "",
  priority: "",
  platform: "",
  assigned: "",
  contact: "",
  due: "",
  added: "",
  sort: "followUp",
};

export function filterLeads(leads: LeadJSON[], filters: LeadFilters, userId: string, today = karachiDate()): LeadJSON[] {
  const q = filters.q.trim().toLowerCase();
  const weekAhead = addDays(today, 7);
  const filtered = leads.filter((lead) => {
    if (filters.status && lead.status !== filters.status) return false;
    if (filters.priority && lead.priority !== filters.priority) return false;
    if (filters.platform && lead.platform !== filters.platform) return false;
    if (filters.assigned === "me" && lead.assignee?.id !== userId) return false;
    if (filters.assigned === "none" && lead.assignee) return false;
    if (filters.assigned && !["me", "none", ""].includes(filters.assigned) && lead.assignee?.id !== filters.assigned) {
      return false;
    }
    if (filters.contact === "direct" && !lead.hasDirectContact) return false;
    if (filters.contact === "email" && !lead.email.trim()) return false;
    if (filters.contact === "phone" && !(lead.phone.trim() || lead.whatsapp.trim())) return false;
    if (filters.contact === "missing" && lead.hasDirectContact) return false;
    if (filters.added === "today" && lead.dateAddedOn !== today) return false;
    if (filters.due) {
      const due = lead.nextFollowUp;
      const open = !TERMINAL.has(lead.statusKey);
      if (filters.due === "none" && due) return false;
      if (filters.due === "overdue" && !(open && due && due < today)) return false;
      if (filters.due === "today" && !(open && due === today)) return false;
      if (filters.due === "upcoming" && !(open && due && due > today && due <= weekAhead)) return false;
    }
    if (!q) return true;
    const hay = [
      lead.clientName,
      lead.company,
      lead.location,
      lead.need,
      lead.notes,
      lead.message,
      lead.email,
      lead.phone,
      lead.whatsapp,
      lead.linkedin,
      lead.website,
      lead.otherSocials,
      lead.postUrl,
      lead.budget,
      lead.assignee?.name,
    ]
      .filter(Boolean)
      .join("\n")
      .toLowerCase();
    return hay.includes(q);
  });

  const copy = [...filtered];
  copy.sort((a, b) => compareLeads(a, b, filters.sort));
  return copy;
}

function compareLeads(a: LeadJSON, b: LeadJSON, sort: string): number {
  if (sort === "name") return a.clientName.localeCompare(b.clientName);
  if (sort === "added") return b.dateAdded.localeCompare(a.dateAdded);
  if (sort === "activity") return (b.lastActivityAt || "").localeCompare(a.lastActivityAt || "");
  if (sort === "priority") {
    const rank = (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9);
    return rank || a.clientName.localeCompare(b.clientName);
  }
  if (!a.nextFollowUp && !b.nextFollowUp) return a.clientName.localeCompare(b.clientName);
  if (!a.nextFollowUp) return 1;
  if (!b.nextFollowUp) return -1;
  return a.nextFollowUp.localeCompare(b.nextFollowUp) || a.clientName.localeCompare(b.clientName);
}
