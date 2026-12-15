export type ActivityJSON = {
  id: string;
  kind: string;
  body: string;
  createdAt: string;
  by: string | null;
};

export type LeadJSON = {
  id: string;
  dateAdded: string;
  dateAddedOn: string;
  platform: string;
  platformKey: string;
  postUrl: string | null;
  clientName: string;
  company: string;
  location: string;
  need: string;
  category: string;
  categoryKey: string;
  priority: "High" | "Med" | "Low" | string;
  priorityKey: string;
  budget: string;
  email: string;
  phone: string;
  whatsapp: string;
  linkedin: string;
  website: string;
  otherSocials: string;
  message: string;
  status: string;
  statusKey: string;
  assignee: { id: string; name: string } | null;
  contactedOn: string | null;
  lastActivityAt: string | null;
  nextFollowUp: string | null;
  notes: string;
  hasDirectContact: boolean;
  createdAt: string;
  updatedAt: string;
  activities: ActivityJSON[];
};

export type PersonJSON = {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "MEMBER" | "CLIENT";
  duty: "ALL" | "OUTREACH" | "DELIVERY";
  receivesNewLeads: boolean;
  monthlySalary: number;
  createdAt: string;
};

export type FollowUpJSON = {
  id: string;
  clientName: string;
  company: string;
  location: string;
  priority: string;
  status: string;
  nextFollowUp: string;
  hasDirectContact: boolean;
  assignee: string | null;
};

export type DashboardJSON = {
  today: string;
  greeting: string;
  dateLabel: string;
  counts: Record<string, number>;
  overdue: number;
  dueToday: number;
  newToday: number;
  replies: number;
  followUps: FollowUpJSON[];
  byPerson: {
    id: string;
    name: string;
    role: "ADMIN" | "MEMBER" | "CLIENT";
    count: number;
    latest: { body: string; at: string } | null;
  }[];
  weekActivity: number;
};
